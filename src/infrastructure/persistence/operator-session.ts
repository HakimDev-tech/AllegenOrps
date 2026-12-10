import type { OperatorIdentity } from "./operators";

let activeOperator: OperatorIdentity | null = null;

export function establishOperatorSession(operator: OperatorIdentity): void {
  activeOperator = Object.freeze({ ...operator });
}

export function clearOperatorSession(): void {
  activeOperator = null;
}

export function getOperatorSession(): OperatorIdentity | null {
  return activeOperator;
}

export function requireOperator(): OperatorIdentity {
  if (!activeOperator) throw new Error("An authenticated local operator session is required.");
  return activeOperator;
}

export function getCurrentOperatorId(): string {
  return requireOperator().id;
}

export function requireOperatorRole(...roles: OperatorIdentity["role"][]): OperatorIdentity {
  const operator = requireOperator();
  if (!roles.includes(operator.role)) throw new Error("Your local operator role does not permit this action.");
  return operator;
}
