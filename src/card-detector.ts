import {
  AdaptiveThresholdTypes,
  BorderTypes,
  ContourApproximationModes,
  DataTypes,
  Mat,
  MatVector,
  MorphShapes,
  OpenCV,
  Point,
  PointVector,
  RetrievalModes,
  Scalar,
  Size,
  ThresholdTypes,
} from 'react-native-fast-opencv';
import { cardScore, orderCorners, type Quad } from './card-outline';

/**
 * The best card-shaped outline in a small grayscale image, or null: the live version of the server's card finder
 * (nexustcg `src/infrastructure/recognition/card-finder.ts`). Runs on the camera's frame thread.
 *
 * One edge map is not enough on a real table: a dark-bordered card on a dark play mat shows only in a soft edge
 * map or a threshold, a light card in a strict one. So it looks in four maps and keeps the outline that fits a
 * card best (`cardScore`). Tuned on frames from a phone: 21 of 29 cards found, against 7 with one map.
 */
export function findCard(luma: Uint8Array, width: number, height: number): Quad | null {
  'worklet';
  const gray = Mat.createFromBuffer('uint8', height, width, 1, luma);
  OpenCV.GaussianBlur(gray, gray, Size.create(3, 3), 0);
  const kernel = OpenCV.getStructuringElement(MorphShapes.MORPH_RECT, Size.create(3, 3));
  const thicken = (map: Mat) => OpenCV.dilate(map, map, kernel, Point.create(-1, -1), 1, BorderTypes.BORDER_CONSTANT, Scalar.create(0));

  const maps: Mat[] = [];
  for (const [low, high] of [
    [50, 150],
    [20, 60],
  ]) {
    const edges = Mat.create(0, 0, DataTypes.CV_8U);
    OpenCV.Canny(gray, edges, low, high);
    thicken(edges);
    maps.push(edges);
  }
  const otsu = Mat.create(0, 0, DataTypes.CV_8U);
  OpenCV.threshold(gray, otsu, 0, 255, ThresholdTypes.THRESH_BINARY + ThresholdTypes.THRESH_OTSU);
  maps.push(otsu);
  const local = Mat.create(0, 0, DataTypes.CV_8U);
  OpenCV.adaptiveThreshold(gray, local, 255, AdaptiveThresholdTypes.ADAPTIVE_THRESH_MEAN_C, ThresholdTypes.THRESH_BINARY_INV, 15, 5);
  thicken(local);
  maps.push(local);

  const frame = width * height;
  let best: Quad | null = null;
  let bestScore = 0;
  for (const map of maps) {
    const contours = MatVector.create();
    // Not only the outermost outlines: on a play mat the card sits inside a bigger one.
    OpenCV.findContours(map, contours, RetrievalModes.RETR_LIST, ContourApproximationModes.CHAIN_APPROX_SIMPLE);
    for (let i = 0; i < contours.length; i++) {
      const contour = contours.get(i);
      const area = OpenCV.contourArea(contour).value;
      if (area < 0.02 * frame || area > 0.7 * frame) continue;
      const hull = Mat.create(0, 0, DataTypes.CV_32S);
      OpenCV.convexHull(contour, hull);
      const length = OpenCV.arcLength(hull, true).value;
      // rounded card corners need a looser fit
      for (const epsilon of [0.02, 0.04, 0.06]) {
        const approx = PointVector.create();
        OpenCV.approxPolyDP(hull, approx, epsilon * length, true);
        if (approx.length !== 4) continue;
        const quad = orderCorners([0, 1, 2, 3].map((j) => ({ x: approx.get(j).x, y: approx.get(j).y })));
        const score = cardScore(quad, width, height);
        if (score > bestScore) {
          best = quad;
          bestScore = score;
        }
        break;
      }
    }
  }
  return best;
}
