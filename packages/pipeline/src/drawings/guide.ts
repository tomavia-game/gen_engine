import { DRAWING_LIMITS, DRAWING_TOKENS } from "@gen/spec";
import { late } from "../compile/idea/late";

const OWN_GUIDE = `Each drawing is a small set of cut-out parts that the engine moves like a puppet, so it is drawn once, standing still, seen from the side and facing right.
- The sheet: x grows to the right, y grows downwards. w and h are its size, at most ${DRAWING_LIMITS.size} each. A person is drawn on a sheet of 100 by 120: feet on y 118, hips near y 69, shoulders near y 40, chin near y 30, the top of the head near y 14, the middle of the body near x 47. An adult's head is a seventh of their height, never bigger.
- Parts of a figure: leg_back, arm_back, leg_front, body, head, arm_front, and held for what is in the hand. A beast has body, head, tail and four legs as leg_back and leg_front. A flyer has body, head, wing_back and wing_front. A machine has body and wheel_back and wheel_front when it rolls. A blob or a thing is a body with extras. glow is only for what gives light (eyes, a lamp, a blade that burns).
- px and py are the joint a part turns around: the shoulder for an arm, the hip for a leg, the neck for a head, the grip for held, the hub for a wheel. Draw arms and legs hanging straight down from their joint, and let every part overlap the body a little so that no gap opens when it moves.
- z is the order: far arm and far leg behind the body, near arm in front.
- Shapes: path data with absolute commands (M L C Q Z), closed, on the same sheet for all parts. Large shapes first, details on top. Each shape says which colour it uses (${DRAWING_TOKENS.join(", ")}) and a shade from -1 darker to 1 lighter. The engine adds the outline, the shadow and the wear itself: draw none of them.
- What makes it good: a silhouette that nobody else in the game has (a coat, a hat, a stoop, a load on the back), big shapes with a clear angle, two or three tones, one place for the accent colour. Fabric hangs, metal has edges, people have weight. No smiling cartoon face, no big round head, no outline around every detail, no text.`;

export const drawingGuide = (): string => late.DRAWING_GUIDE ?? OWN_GUIDE;
