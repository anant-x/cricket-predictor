export function getNextBall(overNumber: number, ballNumber: number) {
  if (ballNumber === 6) {
    return {
      overNumber: overNumber + 1,
      ballNumber: 1
    };
  }

  return {
    overNumber,
    ballNumber: ballNumber + 1
  };
}

export function formatBall(overNumber: number, ballNumber: number) {
  return `${overNumber}.${ballNumber}`;
}

export function ballSortValue(overNumber: number, ballNumber: number) {
  return overNumber * 6 + ballNumber;
}

export function isFinalPredictionBall(
  overNumber: number,
  ballNumber: number,
  oversLimit: number
) {
  return overNumber === oversLimit - 1 && ballNumber === 6;
}

export function isInsidePredictionWindow(overNumber: number, oversLimit: number) {
  return overNumber >= 0 && overNumber < oversLimit;
}
