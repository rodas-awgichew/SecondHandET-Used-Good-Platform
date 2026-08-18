import { Condition } from "@/types";

export function conditionLabel(condition: Condition): string {
  switch (condition) {
    case "brand_new":
      return "New";
    case "lightly_used":
      return "Like New";
    case "fair":
      return "Fair";
  }
}

export function conditionBadgeClass(condition: Condition): string {
  switch (condition) {
    case "brand_new":
      return "bg-primary-50 text-primary-700 border-primary-100";
    case "lightly_used":
      return "bg-tertiary-50 text-tertiary-foreground border-tertiary-100";
    case "fair":
      return "bg-secondary-50 text-secondary border-secondary-100";
  }
}

export function formatPrice(price: number): string {
  return `${price.toLocaleString()} ETB`;
}
