/**
 * G2: life's part of the guide glue. The life system adds no objective type, so it has no
 * `how` line of its own; it adds the street event in progress and the characters who may
 * come along to the free-roam list (todo.ts).
 */
import { registerTodoSource } from "../tutorial/todo";
import { lifeTodo } from "./todo";

/** The free-roam source of life (one line in register.ts). */
export function registerLifeHow(): void {
  registerTodoSource(lifeTodo);
}
