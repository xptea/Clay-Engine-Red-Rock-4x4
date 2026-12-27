import { input } from "clay";
import { truck, wants } from "./drive";

// What the player is asking for, from keys or a pad.
export const hands = { busy: false, handBack: false, reset: false, mute: false, stats: false };
export function readHands(): void {
    let gas = (input.keyboard.isDown("KeyW") || input.keyboard.isDown("ArrowUp") ? 1 : 0) - (input.keyboard.isDown("KeyS") || input.keyboard.isDown("ArrowDown") ? 1 : 0);
    let steer = (input.keyboard.isDown("KeyD") || input.keyboard.isDown("ArrowRight") ? 1 : 0) - (input.keyboard.isDown("KeyA") || input.keyboard.isDown("ArrowLeft") ? 1 : 0);
    let hold = input.keyboard.isDown("Space");
    hands.handBack = input.keyboard.justPressed("Enter");
    hands.reset = input.keyboard.justPressed("KeyR");
    hands.mute = input.keyboard.justPressed("KeyM");
    hands.stats = input.keyboard.justPressed("F2");
    for (const p of input.gamepads) {
        const x = p.axes[0];
        if (Math.abs(x) > 0.12) steer = Math.sign(x) * Math.pow((Math.abs(x) - 0.12) / 0.88, 1.4);
        const pull = p.buttons[7].value - p.buttons[6].value;
        if (Math.abs(pull) > 0.04) gas = pull;
        hold = hold || p.buttons[0].pressed;
        hands.handBack = hands.handBack || p.buttons[3].justPressed;
        hands.reset = hands.reset || p.buttons[1].justPressed;
    }
    hands.busy = gas !== 0 || steer !== 0 || hold;
    wants.steer = steer;
    wants.hold = hold;
    // One pedal brakes until the truck stops, then backs it up.
    const against = gas !== 0 && Math.abs(truck.speed) > 0.7 && Math.sign(gas) !== Math.sign(truck.speed);
    wants.throttle = against ? 0 : gas;
    wants.brake = against ? Math.abs(gas) : 0;
}
