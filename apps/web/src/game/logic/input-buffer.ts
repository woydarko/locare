/** Remembers the last press of each action so it can fire when the player becomes able to act. */
export class InputBuffer<A extends string = string> {
  private pressed = new Map<A, number>()
  constructor(private windowMs: number) {}
  push(action: A, t: number) { this.pressed.set(action, t) }
  consume(action: A, t: number): boolean {
    const at = this.pressed.get(action)
    this.pressed.delete(action)
    return at !== undefined && t - at <= this.windowMs
  }
}
