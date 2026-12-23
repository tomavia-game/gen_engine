import type { BehaviorElement } from "./element";

export const BEHAVIOR_ELEMENTS: readonly BehaviorElement[] = [
  {
    "id": "lantern_stalker",
    "kind": "behavior",
    "title": "Lantern Stalker",
    "summary": "It creeps unseen through the dark, then burns bright like a lantern before it fires. It can only be hit while it glows, so strike fast before it fades back into the black.",
    "archetypes": [
      "ambusher",
      "sniper"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "dark",
      "ambush",
      "ranged",
      "metroidvania_lite"
    ],
    "needs": [],
    "behavior": {
      "id": "lantern_stalker",
      "states": [
        {
          "id": "lurking",
          "enter": [
            {
              "do": "hide",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "light_off",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "move_toward_player",
              "n": 0.7,
              "ref": "",
              "text": ""
            }
          ],
          "every": 0.5,
          "transitions": [
            {
              "to": "flare",
              "when": "player_near",
              "n": 5,
              "ref": ""
            }
          ]
        },
        {
          "id": "flare",
          "enter": [
            {
              "do": "show",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "light_on",
              "n": 4,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.8,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1,
          "transitions": [
            {
              "to": "strike",
              "when": "timer",
              "n": 0.9,
              "ref": ""
            }
          ]
        },
        {
          "id": "strike",
          "enter": [
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "shoot_at_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "fade",
              "when": "timer",
              "n": 1.8,
              "ref": ""
            }
          ]
        },
        {
          "id": "fade",
          "enter": [
            {
              "do": "light_off",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_away_from_player",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "move_away_from_player",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 0.5,
          "transitions": [
            {
              "to": "lurking",
              "when": "timer",
              "n": 2,
              "ref": ""
            },
            {
              "to": "lurking",
              "when": "player_far",
              "n": 9,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "brood_husk",
    "kind": "behavior",
    "title": "Brood Husk",
    "summary": "A quiet husk that cracks open when you come near and spills out helpers. Kill the brood and the empty husk staggers out and charges.",
    "archetypes": [
      "spawner",
      "brute"
    ],
    "views": [
      "top",
      "side"
    ],
    "tags": [
      "swarm",
      "ambush",
      "dungeon_crawler",
      "boss_rush"
    ],
    "needs": [
      "minion"
    ],
    "behavior": {
      "id": "brood_husk",
      "states": [
        {
          "id": "dormant",
          "enter": [
            {
              "do": "hide",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1,
          "transitions": [
            {
              "to": "hatch",
              "when": "player_near",
              "n": 4,
              "ref": ""
            }
          ]
        },
        {
          "id": "hatch",
          "enter": [
            {
              "do": "show",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 1,
              "ref": "",
              "text": ""
            },
            {
              "do": "spawn_minion",
              "n": 2,
              "ref": "$minion",
              "text": ""
            },
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "The husk splits open!"
            }
          ],
          "tick": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1,
          "transitions": [
            {
              "to": "brood",
              "when": "timer",
              "n": 1.2,
              "ref": ""
            }
          ]
        },
        {
          "id": "brood",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "spawn_minion",
              "n": 2,
              "ref": "$minion",
              "text": ""
            }
          ],
          "every": 3,
          "transitions": [
            {
              "to": "husk",
              "when": "minions_dead",
              "n": 0,
              "ref": ""
            },
            {
              "to": "husk",
              "when": "timer",
              "n": 8,
              "ref": ""
            }
          ]
        },
        {
          "id": "husk",
          "enter": [
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "The husk is empty. Strike now!"
            },
            {
              "do": "move_toward_player",
              "n": 0.8,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "move_toward_player",
              "n": 0.8,
              "ref": "",
              "text": ""
            }
          ],
          "every": 0.5,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "backpedal_barrage",
    "kind": "behavior",
    "title": "Backpedal Barrage",
    "summary": "It fires while retreating, then stops to reload. Chase it during the reload, but be ready for a close-range fan if you crowd it.",
    "archetypes": [
      "shooter",
      "sniper"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "run_and_gun",
      "twin_stick_shooter",
      "ranged",
      "rhythm"
    ],
    "needs": [],
    "behavior": {
      "id": "backpedal_barrage",
      "states": [
        {
          "id": "kite",
          "enter": [
            {
              "do": "move_away_from_player",
              "n": 0.9,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "every": 2,
          "transitions": [
            {
              "to": "reload",
              "when": "timer",
              "n": 4,
              "ref": ""
            },
            {
              "to": "reload",
              "when": "player_near",
              "n": 2.5,
              "ref": ""
            }
          ]
        },
        {
          "id": "reload",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "panic",
              "when": "player_near",
              "n": 2.2,
              "ref": ""
            },
            {
              "to": "kite",
              "when": "timer",
              "n": 1.6,
              "ref": ""
            }
          ]
        },
        {
          "id": "panic",
          "enter": [
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1.1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "recover",
              "when": "timer",
              "n": 1.5,
              "ref": ""
            }
          ]
        },
        {
          "id": "recover",
          "enter": [
            {
              "do": "move_away_from_player",
              "n": 1.3,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "kite",
              "when": "timer",
              "n": 2,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "reload_rush",
    "kind": "behavior",
    "title": "Reload Rush",
    "summary": "It fires a volley, then runs at you while reloading and fires a close fan. Step aside during the rush and strike before it backs away.",
    "archetypes": [
      "shooter",
      "chaser"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "action_platformer",
      "run_and_gun",
      "ranged",
      "berserk"
    ],
    "needs": [],
    "behavior": {
      "id": "reload_rush",
      "states": [
        {
          "id": "volley",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.8,
          "transitions": [
            {
              "to": "rush",
              "when": "player_near",
              "n": 3,
              "ref": ""
            },
            {
              "to": "rush",
              "when": "timer",
              "n": 3,
              "ref": ""
            }
          ]
        },
        {
          "id": "rush",
          "enter": [
            {
              "do": "move_toward_player",
              "n": 1.5,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "point_blank",
              "when": "player_near",
              "n": 1.8,
              "ref": ""
            },
            {
              "to": "retreat",
              "when": "timer",
              "n": 2.2,
              "ref": ""
            }
          ]
        },
        {
          "id": "point_blank",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "retreat",
              "when": "timer",
              "n": 1.5,
              "ref": ""
            }
          ]
        },
        {
          "id": "retreat",
          "enter": [
            {
              "do": "move_away_from_player",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "volley",
              "when": "timer",
              "n": 1.8,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "ward",
    "kind": "behavior",
    "title": "Oathbound Bulwark",
    "summary": "It calls wardens and hides behind a shield until they fall. Break the helpers, then punish it while it is exposed.",
    "archetypes": [
      "brute"
    ],
    "views": [
      "top"
    ],
    "tags": [
      "shield",
      "guard",
      "summoner",
      "action_platformer",
      "top_down_adventure"
    ],
    "needs": [
      "minion"
    ],
    "behavior": {
      "id": "ward",
      "states": [
        {
          "id": "call",
          "enter": [
            {
              "do": "spawn_minion",
              "n": 2,
              "ref": "$minion",
              "text": ""
            },
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "It raises a shield! Break its helpers to drop it."
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "warded",
              "when": "always",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "warded",
          "enter": [
            {
              "do": "become_invulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "broken",
              "when": "minions_dead",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "broken",
          "enter": [
            {
              "do": "become_vulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.6,
              "ref": "",
              "text": ""
            },
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "The oath breaks! Hit it now!"
            }
          ],
          "tick": [
            {
              "do": "move_toward_player",
              "n": 1.4,
              "ref": "",
              "text": ""
            },
            {
              "do": "shoot_at_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "tithe",
    "kind": "behavior",
    "title": "Grief Tithe",
    "summary": "It sends helpers to fight while it stays open; when they fall it shields and heals in grief. Wait out the glow, then punish it.",
    "archetypes": [
      "spawner",
      "healer"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "summoner",
      "shield",
      "healer",
      "trick",
      "dungeon_crawler"
    ],
    "needs": [
      "minion"
    ],
    "behavior": {
      "id": "tithe",
      "states": [
        {
          "id": "tithe",
          "enter": [
            {
              "do": "spawn_minion",
              "n": 2,
              "ref": "$minion",
              "text": ""
            },
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "It draws on its brood. Strike it while they live!"
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "mourn",
              "when": "minions_dead",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "mourn",
          "enter": [
            {
              "do": "become_invulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "heal_self",
              "n": 20,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "exposed",
              "when": "timer",
              "n": 3,
              "ref": ""
            }
          ]
        },
        {
          "id": "exposed",
          "enter": [
            {
              "do": "become_vulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "second_wind_run",
    "kind": "behavior",
    "title": "Second Wind Run",
    "summary": "When badly hurt, it bolts away to catch its breath and mend, then comes back faster. Chase it down and hit it while it is healing.",
    "archetypes": [
      "chaser",
      "guard",
      "shooter"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "action_platformer",
      "roguelite_chambers",
      "healer",
      "berserk"
    ],
    "needs": [],
    "behavior": {
      "id": "second_wind_run",
      "states": [
        {
          "id": "fighting",
          "enter": [],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "flee",
              "when": "hp_below",
              "n": 35,
              "ref": ""
            }
          ]
        },
        {
          "id": "flee",
          "enter": [
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "It's badly hurt and running to mend!"
            },
            {
              "do": "move_away_from_player",
              "n": 1.5,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "mend",
              "when": "timer",
              "n": 2,
              "ref": ""
            }
          ]
        },
        {
          "id": "mend",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "heal_self",
              "n": 10,
              "ref": "",
              "text": ""
            }
          ],
          "every": 0.6,
          "transitions": [
            {
              "to": "rage",
              "when": "hit",
              "n": 0,
              "ref": ""
            },
            {
              "to": "rage",
              "when": "timer",
              "n": 1.8,
              "ref": ""
            }
          ]
        },
        {
          "id": "rage",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.5,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1.5,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "final_fuse",
    "kind": "behavior",
    "title": "Final Fuse",
    "summary": "At death's door it stops fighting and drags itself toward the player, sparking faster before it blows. Run out of the blast and it dies for nothing.",
    "archetypes": [
      "brute",
      "charger",
      "chaser"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "boss_rush",
      "survivor_arena",
      "berserk",
      "chase"
    ],
    "needs": [],
    "behavior": {
      "id": "final_fuse",
      "states": [
        {
          "id": "fighting",
          "enter": [],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "overload",
              "when": "hp_below",
              "n": 25,
              "ref": ""
            }
          ]
        },
        {
          "id": "overload",
          "enter": [
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "It's overloading! Get away!"
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "crawl",
              "when": "timer",
              "n": 1,
              "ref": ""
            }
          ]
        },
        {
          "id": "crawl",
          "enter": [
            {
              "do": "move_toward_player",
              "n": 0.7,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 0.8,
          "transitions": [
            {
              "to": "detonate",
              "when": "timer",
              "n": 3,
              "ref": ""
            }
          ]
        },
        {
          "id": "detonate",
          "enter": [
            {
              "do": "explode",
              "n": 3,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "final_barrage",
    "kind": "behavior",
    "title": "Final Barrage",
    "summary": "When nearly dead it roots itself and fires slow ring bursts, then vents heat and is wide open. Rush it during the vent, not during the barrage.",
    "archetypes": [
      "shooter",
      "turret",
      "orbiter"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "twin_stick_shooter",
      "boss_rush",
      "ranged",
      "rhythm"
    ],
    "needs": [],
    "behavior": {
      "id": "final_barrage",
      "states": [
        {
          "id": "fighting",
          "enter": [],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "last_stand",
              "when": "hp_below",
              "n": 30,
              "ref": ""
            }
          ]
        },
        {
          "id": "last_stand",
          "enter": [
            {
              "do": "say",
              "n": 0,
              "ref": "",
              "text": "It's making a last stand!"
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.8,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "barrage",
              "when": "timer",
              "n": 1,
              "ref": ""
            }
          ]
        },
        {
          "id": "barrage",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_ring",
              "n": 6,
              "ref": "",
              "text": ""
            }
          ],
          "every": 2,
          "transitions": [
            {
              "to": "vent",
              "when": "timer",
              "n": 4,
              "ref": ""
            }
          ]
        },
        {
          "id": "vent",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 1,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "barrage",
              "when": "timer",
              "n": 2,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "three_beat_trickster",
    "kind": "behavior",
    "title": "Three-Beat Trickster",
    "summary": "It feints twice on the beat and fires for real on the third, then rests. Count the tells and dodge only the last one.",
    "archetypes": [
      "shooter",
      "orbiter",
      "turret"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "rhythm",
      "ranged",
      "trick",
      "twin_stick_shooter"
    ],
    "needs": [],
    "behavior": {
      "id": "three_beat_trickster",
      "states": [
        {
          "id": "first_feint",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.5,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "second_feint",
              "when": "timer",
              "n": 0.6,
              "ref": ""
            }
          ]
        },
        {
          "id": "second_feint",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.5,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "true_shot",
              "when": "timer",
              "n": 0.6,
              "ref": ""
            }
          ]
        },
        {
          "id": "true_shot",
          "enter": [
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.2,
          "transitions": [
            {
              "to": "rest",
              "when": "timer",
              "n": 1.3,
              "ref": ""
            }
          ]
        },
        {
          "id": "rest",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "first_feint",
              "when": "timer",
              "n": 1.2,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "crescendo_charger",
    "kind": "behavior",
    "title": "Crescendo Charger",
    "summary": "It charges in three quickening beats, each faster than the last, then stands spent and catches its breath. Survive the crescendo and punish the silence.",
    "archetypes": [
      "charger",
      "hopper"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "rhythm",
      "berserk",
      "precision_platformer",
      "run_and_gun"
    ],
    "needs": [],
    "behavior": {
      "id": "crescendo_charger",
      "states": [
        {
          "id": "slow_beat",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.8,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 0.5,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "quick_beat",
              "when": "timer",
              "n": 0.9,
              "ref": ""
            }
          ]
        },
        {
          "id": "quick_beat",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.6,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "fastest_beat",
              "when": "timer",
              "n": 0.8,
              "ref": ""
            }
          ]
        },
        {
          "id": "fastest_beat",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.4,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1.5,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "spent",
              "when": "timer",
              "n": 0.7,
              "ref": ""
            }
          ]
        },
        {
          "id": "spent",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "heal_self",
              "n": 5,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 0.3,
          "transitions": [
            {
              "to": "slow_beat",
              "when": "timer",
              "n": 1.6,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "dark_fuse",
    "kind": "behavior",
    "title": "Dark Fuse",
    "summary": "A creeping bomb whose fuse burns only in shadow. Light snuffs the fuse and leaves it harmless for a moment; keep it lit or get clear.",
    "archetypes": [
      "exploder",
      "walker"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "dark",
      "action_platformer",
      "survivor_arena",
      "trick"
    ],
    "needs": [],
    "behavior": {
      "id": "dark_fuse",
      "states": [
        {
          "id": "fuse_burn",
          "enter": [
            {
              "do": "move_toward_player",
              "n": 0.9,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "snuffed",
              "when": "in_light",
              "n": 0,
              "ref": ""
            },
            {
              "to": "blast",
              "when": "player_near",
              "n": 1.5,
              "ref": ""
            },
            {
              "to": "blast",
              "when": "timer",
              "n": 6,
              "ref": ""
            }
          ]
        },
        {
          "id": "snuffed",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "fuse_burn",
              "when": "timer",
              "n": 2,
              "ref": ""
            }
          ]
        },
        {
          "id": "blast",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "explode",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": []
        }
      ]
    }
  },
  {
    "id": "overreach_warden",
    "kind": "behavior",
    "title": "Overreach Warden",
    "summary": "A post-bound guard whose shield only holds while it stands on its mark. Bait it into a chase, then punish it far from home before it walks back and raises the shield again.",
    "archetypes": [
      "guard",
      "shielded"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "action_platformer",
      "metroidvania_lite",
      "guard",
      "shield"
    ],
    "needs": [],
    "behavior": {
      "id": "overreach_warden",
      "states": [
        {
          "id": "hold",
          "enter": [
            {
              "do": "become_invulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "challenge",
              "when": "player_near",
              "n": 5,
              "ref": ""
            }
          ]
        },
        {
          "id": "challenge",
          "enter": [
            {
              "do": "play_tell",
              "n": 0.8,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "sally",
              "when": "timer",
              "n": 1,
              "ref": ""
            },
            {
              "to": "hold",
              "when": "player_far",
              "n": 6,
              "ref": ""
            }
          ]
        },
        {
          "id": "sally",
          "enter": [
            {
              "do": "become_vulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_toward_player",
              "n": 1.3,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "recall",
              "when": "timer",
              "n": 6,
              "ref": ""
            },
            {
              "to": "recall",
              "when": "player_far",
              "n": 10,
              "ref": ""
            }
          ]
        },
        {
          "id": "recall",
          "enter": [
            {
              "do": "move_home",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "hold",
              "when": "timer",
              "n": 4,
              "ref": ""
            },
            {
              "to": "sally",
              "when": "player_near",
              "n": 3,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "glare_riposte",
    "kind": "behavior",
    "title": "Glare Riposte",
    "summary": "When struck, it flares with a shield and answers with a ring of shots before tiring. Wait out the glow, dodge the ring, and strike while it is spent.",
    "archetypes": [
      "turret",
      "shooter",
      "orbiter"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "twin_stick_shooter",
      "boss_rush",
      "reaction",
      "counter",
      "ranged"
    ],
    "needs": [],
    "behavior": {
      "id": "glare_riposte",
      "states": [
        {
          "id": "watch",
          "enter": [],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "flare",
              "when": "hit",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "flare",
          "enter": [
            {
              "do": "become_invulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.8,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "burst",
              "when": "timer",
              "n": 0.8,
              "ref": ""
            }
          ]
        },
        {
          "id": "burst",
          "enter": [
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_ring",
              "n": 6,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "spent",
              "when": "timer",
              "n": 1.5,
              "ref": ""
            }
          ]
        },
        {
          "id": "spent",
          "enter": [
            {
              "do": "become_vulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "watch",
              "when": "timer",
              "n": 1.2,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "swing_feint",
    "kind": "behavior",
    "title": "Swing Feint",
    "summary": "When the player swings, it vanishes and slips away, then reappears with a warning glow and a fan of shots. Do not chase the vanish; wait for the glow, dodge, and punish the reload.",
    "archetypes": [
      "ambusher",
      "shooter",
      "sniper"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "action_platformer",
      "stealth_puzzle",
      "reaction",
      "feint",
      "ambush"
    ],
    "needs": [],
    "behavior": {
      "id": "swing_feint",
      "states": [
        {
          "id": "ready",
          "enter": [],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "duck",
              "when": "player_attacking",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "duck",
          "enter": [
            {
              "do": "hide",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "move_away_from_player",
              "n": 1.2,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "peek",
              "when": "timer",
              "n": 0.8,
              "ref": ""
            }
          ]
        },
        {
          "id": "peek",
          "enter": [
            {
              "do": "show",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.6,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "counter",
              "when": "timer",
              "n": 0.6,
              "ref": ""
            }
          ]
        },
        {
          "id": "counter",
          "enter": [
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 2,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "ready",
              "when": "timer",
              "n": 1.5,
              "ref": ""
            }
          ]
        }
      ]
    }
  },
  {
    "id": "peeking_guard",
    "kind": "behavior",
    "title": "Peeking Guard",
    "summary": "It keeps its shield up and only lowers it to take a shot, so the safe moment is the instant after it peeks out. Wait out the shielded phase, then punish the opening before it snaps back.",
    "archetypes": [
      "shielded",
      "guard"
    ],
    "views": [
      "side",
      "top"
    ],
    "tags": [
      "shield",
      "rhythm",
      "guard",
      "dungeon_crawler"
    ],
    "needs": [],
    "behavior": {
      "id": "peeking_guard",
      "states": [
        {
          "id": "shield_up",
          "enter": [
            {
              "do": "become_invulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "peek",
              "when": "timer",
              "n": 2.2,
              "ref": ""
            }
          ]
        },
        {
          "id": "peek",
          "enter": [
            {
              "do": "become_vulnerable",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "play_tell",
              "n": 0.6,
              "ref": "",
              "text": ""
            },
            {
              "do": "face_player",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [
            {
              "do": "shoot_at_player",
              "n": 1,
              "ref": "",
              "text": ""
            }
          ],
          "every": 1.5,
          "transitions": [
            {
              "to": "shield_up",
              "when": "timer",
              "n": 1.6,
              "ref": ""
            },
            {
              "to": "stagger",
              "when": "hit",
              "n": 0,
              "ref": ""
            }
          ]
        },
        {
          "id": "stagger",
          "enter": [
            {
              "do": "emit_sparks",
              "n": 0,
              "ref": "",
              "text": ""
            },
            {
              "do": "stop",
              "n": 0,
              "ref": "",
              "text": ""
            }
          ],
          "tick": [],
          "every": 1,
          "transitions": [
            {
              "to": "shield_up",
              "when": "timer",
              "n": 1.4,
              "ref": ""
            }
          ]
        }
      ]
    }
  }
];
