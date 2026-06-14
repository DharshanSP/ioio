const SpiralMath = (() => {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const B = Math.log(PHI) / (Math.PI / 2);

  /**
   * Get a point on the golden spiral at angle theta.
   */
  function getPoint(theta, a = 1, offsetX = 0, offsetY = 0) {
    const r = a * Math.exp(B * theta);
    return {
      x: offsetX + r * Math.cos(theta),
      y: offsetY + r * Math.sin(theta),
      r,
      theta
    };
  }

  /**
   * Generate N points along the golden spiral.
   */
  function generatePoints(count, a, offsetX, offsetY, startTheta = 0, thetaStep = 0.5) {
    const points = [];
    for (let i = 0; i < count; i++) {
      const theta = startTheta + i * thetaStep;
      const point = getPoint(theta, a, offsetX, offsetY);
      point.index = i;
      points.push(point);
    }
    return points;
  }

  /**
   * Map normalized scroll progress (0 to 1) to a position along the spiral.
   */
  function getPositionOnPath(t, totalTheta, a, offsetX, offsetY) {
    const theta = t * totalTheta;
    return getPoint(theta, a, offsetX, offsetY);
  }

  /**
   * Get the tangent direction at a point on the spiral.
   */
  function getTangent(theta, a = 1) {
    const r = a * Math.exp(B * theta);
    const dr = r * B;
    const dx = dr * Math.cos(theta) - r * Math.sin(theta);
    const dy = dr * Math.sin(theta) + r * Math.cos(theta);
    const len = Math.sqrt(dx * dx + dy * dy);
    return { x: dx / len, y: dy / len };
  }

  return { PHI, B, getPoint, generatePoints, getPositionOnPath, getTangent };
})();