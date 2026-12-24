import { registerTodoSource } from "../tutorial/todo";
import { lifeTodo } from "./todo";

export function registerLifeHow(): void {
  registerTodoSource(lifeTodo);
}
