export function validateMenuName(name: string): boolean {
  return typeof name === "string" && name.trim().length >= 2 && name.trim().length <= 100;
}

export function validateMenuPrice(price: number): boolean {
  return Number.isInteger(price) && price >= 0;
}

export function validateCategoryName(name: string): boolean {
  return typeof name === "string" && name.trim().length >= 2 && name.trim().length <= 50;
}
