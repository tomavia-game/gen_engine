# Blind judging of the motion captures

Three judges (fresh sessions of the round's own model, no context) each saw the eight strips `motion-<camera>-A.webp` and `-B.webp` (12 consecutive frames across a steering switch of the scripted slalom in Heat Run) and were told one of each pair is older and one newer, at random. None read `motion-key.json`. The third was told to assume there is no difference unless the frames show one.

| Camera | After is | Judge 1 | Judge 2 | Judge 3 (sceptic) | Result |
|---|---|---|---|---|---|
| chase | A | A (medium-high) | A (medium-low) | A (medium) | 3 of 3 for the new build |
| first person | A | A (medium) | A (medium) | A (low to medium) | 3 of 3 for the new build |
| overhead | A | B (low) | B (low) | no visible difference (low) | 0 of 3 for the new build; 2 preferred the old |
| 2D fallback | B | no visible difference | no visible difference | no visible difference | no difference visible in stills |

What they saw. Chase and first person, old build: the road runs diagonally through every frame and the scenery slides sideways (the camera sat about 99 degrees behind the car's heading in a turn); new build: the road runs up the middle of the frame and the car stays centred. Overhead: the old strip holds one orientation; in the new one the world turns under the car as the view follows its heading sooner, and two judges found the fixed view easier to follow in stills (both with low confidence, and both said a heading-up view may be intended). The 2D strips differ only in how the car's sprite turns (the largest step went from 23 to 9 degrees on the city game), which is too small to see at this size.

Limits: still frames show where the camera points, not how the motion feels; they cannot show the stutter on a 50 Hz display that the numbers show (20 repeated or skipped frames of 49 before, 0 after). The overhead result is a real signal against following the heading faster from above: the follow there is deliberately the loosest (`MOTION.follow.overhead`), and it is listed as an open question in the stream doc rather than counted as an improvement.
