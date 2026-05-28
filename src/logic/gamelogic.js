export function calculatePenalty(diff) {
  return (diff * (diff + 1)) / 2;
}

export function getRandomTrump() {
  const cols = ["A", "B", "C", "D"];

  return cols[Math.floor(Math.random() * 4)];
}

export function createInitialBoard() {
  return [
    ["red", "red", "red", "red"],
    ["blue", "blue", "red", "red"],
    ["red", "red", "blue", "blue"],
    ["blue", "red", "blue", "blue"],
    ["red", "red", "blue", "red"],
    ["blue", "blue", "blue", "blue"],
  ];
}