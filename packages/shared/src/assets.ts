import type { SemanticAnimationCue } from './domain.js';

export type AssetType =
  | 'egg'
  | 'creature'
  | 'environment'
  | 'clothing'
  | 'accessory'
  | 'furniture'
  | 'prop';

export interface AssetManifestEntry {
  assetId: string;
  version: string;
  type: AssetType;
  url: string | null;
  contentHash: string;
  format: 'gltf' | 'glb' | 'placeholder';
  placeholder: boolean;
  compatibleRigs: string[];
  attachmentPoints: string[];
  supportedAnimations: SemanticAnimationCue[];
  placeholderGeometry: {
    shape: 'egg' | 'creature_capsule' | 'hat_cone' | 'scarf_torus' | 'backpack_box' | 'lamp' | 'rug' | 'plant' | 'cushion' | 'room' | 'prop_sphere';
    color: string;
    scale: [number, number, number];
  };
  publicationStatus: 'placeholder' | 'staging' | 'published';
}

export const DEFAULT_RIG_ID = 'piku_biped_v1';

export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  "egg.starter.v1": {
    "assetId": "egg.starter.v1",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_EASTER_V01.glb",
    "contentHash": "58458c2cff30",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "creature.piku_sprout.v1": {
    "assetId": "creature.piku_sprout.v1",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_EASTER_BUNNY_V01.glb",
    "contentHash": "674123560b33",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "item.explorer_hat.v1": {
    "assetId": "item.explorer_hat.v1",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_WEAR_EXPLORER_HAT_V01.glb",
    "contentHash": "missing-item.explorer_hat.v1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "item.cozy_scarf.v1": {
    "assetId": "item.cozy_scarf.v1",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_WEAR_COZY_BEANIE_V01.glb",
    "contentHash": "missing-item.cozy_scarf.v1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_neck"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "scarf_torus",
      "color": "#e07a5f",
      "scale": [
        0.42,
        0.14,
        0.42
      ]
    },
    "publicationStatus": "published"
  },
  "item.trail_pack.v1": {
    "assetId": "item.trail_pack.v1",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_EXPLORER_PACK_V01.glb",
    "contentHash": "27f6f89802b9",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "item.warm_lamp.v1": {
    "assetId": "item.warm_lamp.v1",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WARM_LAMP_V01.glb",
    "contentHash": "1b20dfb37624",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "lamp",
      "color": "#f5d08a",
      "scale": [
        0.4,
        0.9,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "item.woven_rug.v1": {
    "assetId": "item.woven_rug.v1",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WOVEN_RUG_V01.glb",
    "contentHash": "5c9aaec20e5c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "rug",
      "color": "#c98b6b",
      "scale": [
        2.2,
        0.05,
        1.6
      ]
    },
    "publicationStatus": "published"
  },
  "item.potted_fern.v1": {
    "assetId": "item.potted_fern.v1",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_POTTED_FERN_V01.glb",
    "contentHash": "264d168ac1e0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "plant",
      "color": "#5b9a68",
      "scale": [
        0.55,
        0.85,
        0.55
      ]
    },
    "publicationStatus": "published"
  },
  "item.floor_cushion.v1": {
    "assetId": "item.floor_cushion.v1",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_FLOOR_CUSHION_V01.glb",
    "contentHash": "90c2d75e6f1e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#e8b4a0",
      "scale": [
        0.85,
        0.25,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "env.home_room.v1": {
    "assetId": "env.home_room.v1",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_SANCTUARY_ROOM_V01.glb",
    "contentHash": "1a053155590e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_ANCIENT_GRIFFIN_V01": {
    "assetId": "PIKU_COMP_ANCIENT_GRIFFIN_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_ANCIENT_GRIFFIN_V01.glb",
    "contentHash": "e36493951e6d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_CLOUD_PUP_V01": {
    "assetId": "PIKU_COMP_CLOUD_PUP_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_CLOUD_PUP_V01.glb",
    "contentHash": "27fbc268497c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_DIAMOND_FOX_V01": {
    "assetId": "PIKU_COMP_DIAMOND_FOX_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_DIAMOND_FOX_V01.glb",
    "contentHash": "db8e6b4d291f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_DRAGON_LAVA_V01": {
    "assetId": "PIKU_COMP_DRAGON_LAVA_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_DRAGON_LAVA_V01.glb",
    "contentHash": "4fbdc6cee814",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_EASTER_BUNNY_V01": {
    "assetId": "PIKU_COMP_EASTER_BUNNY_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_EASTER_BUNNY_V01.glb",
    "contentHash": "674123560b33",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_ELF_FAWN_V01": {
    "assetId": "PIKU_COMP_ELF_FAWN_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_ELF_FAWN_V01.glb",
    "contentHash": "bc2373737183",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_GALAXY_CAT_V01": {
    "assetId": "PIKU_COMP_GALAXY_CAT_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_GALAXY_CAT_V01.glb",
    "contentHash": "fbbc39984fae",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_HONEY_PANDA_V01": {
    "assetId": "PIKU_COMP_HONEY_PANDA_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_HONEY_PANDA_V01.glb",
    "contentHash": "01341686433b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_MOSS_BEAR_V01": {
    "assetId": "PIKU_COMP_MOSS_BEAR_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_MOSS_BEAR_V01.glb",
    "contentHash": "b670de79b93c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_MYTHICAL_UNICORN_V01": {
    "assetId": "PIKU_COMP_MYTHICAL_UNICORN_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_MYTHICAL_UNICORN_V01.glb",
    "contentHash": "12f276c471f6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_OCEAN_OTTER_V01": {
    "assetId": "PIKU_COMP_OCEAN_OTTER_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_OCEAN_OTTER_V01.glb",
    "contentHash": "a0e98bd7f2af",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_COMP_YETI_SNOW_V01": {
    "assetId": "PIKU_COMP_YETI_SNOW_V01",
    "version": "1.0.0",
    "type": "creature",
    "url": "/models/PIKU_COMP_YETI_SNOW_V01.glb",
    "contentHash": "31f10f39368a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head",
      "socket_neck",
      "socket_back",
      "socket_hand_r"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "creature_capsule",
      "color": "#8ad4b8",
      "scale": [
        0.85,
        1.0,
        0.85
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_ANCIENT_V01": {
    "assetId": "PIKU_EGG_ANCIENT_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_ANCIENT_V01.glb",
    "contentHash": "e821648faf12",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_BROKEN_HALVES_V01": {
    "assetId": "PIKU_EGG_BROKEN_HALVES_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_BROKEN_HALVES_V01.glb",
    "contentHash": "540eb6596dce",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_CLOUD_V01": {
    "assetId": "PIKU_EGG_CLOUD_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_CLOUD_V01.glb",
    "contentHash": "7a9f6795c282",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_CRACK_SHELL_V01": {
    "assetId": "PIKU_EGG_CRACK_SHELL_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_CRACK_SHELL_V01.glb",
    "contentHash": "64218755525f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_DIAMOND_V01": {
    "assetId": "PIKU_EGG_DIAMOND_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_DIAMOND_V01.glb",
    "contentHash": "f81e638ffb13",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_DRAGON_V01": {
    "assetId": "PIKU_EGG_DRAGON_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_DRAGON_V01.glb",
    "contentHash": "38b41d82a74b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_EASTER_V01": {
    "assetId": "PIKU_EGG_EASTER_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_EASTER_V01.glb",
    "contentHash": "58458c2cff30",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_ELF_V01": {
    "assetId": "PIKU_EGG_ELF_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_ELF_V01.glb",
    "contentHash": "71adb3e1b468",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_GALAXY_V01": {
    "assetId": "PIKU_EGG_GALAXY_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_GALAXY_V01.glb",
    "contentHash": "2707b9e568af",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_HONEY_V01": {
    "assetId": "PIKU_EGG_HONEY_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_HONEY_V01.glb",
    "contentHash": "6d48aeec9a7b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_INCUBATION_NEST_V01": {
    "assetId": "PIKU_EGG_INCUBATION_NEST_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_INCUBATION_NEST_V01.glb",
    "contentHash": "37a74ec87ce5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_MOSS_V01": {
    "assetId": "PIKU_EGG_MOSS_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_MOSS_V01.glb",
    "contentHash": "dc38ebc1b7f2",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_MYTHICAL_V01": {
    "assetId": "PIKU_EGG_MYTHICAL_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_MYTHICAL_V01.glb",
    "contentHash": "6d99fc45c8b7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_OCEAN_V01": {
    "assetId": "PIKU_EGG_OCEAN_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_OCEAN_V01.glb",
    "contentHash": "7d1524119b41",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_EGG_YETI_V01": {
    "assetId": "PIKU_EGG_YETI_V01",
    "version": "1.0.0",
    "type": "egg",
    "url": "/models/PIKU_EGG_YETI_V01.glb",
    "contentHash": "d3bec413247e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [
      "idle",
      "curious_reaction",
      "celebrate"
    ],
    "placeholderGeometry": {
      "shape": "egg",
      "color": "#f6e7cb",
      "scale": [
        0.8,
        1.05,
        0.8
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_BRAMBLE_MARKET_V01": {
    "assetId": "PIKU_ENV_BRAMBLE_MARKET_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_BRAMBLE_MARKET_V01.glb",
    "contentHash": "3013c78fa7a2",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_LANTERN_PLAZA_V01": {
    "assetId": "PIKU_ENV_LANTERN_PLAZA_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_LANTERN_PLAZA_V01.glb",
    "contentHash": "dcff2d468073",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_MOSSLIGHT_FOREST_V01": {
    "assetId": "PIKU_ENV_MOSSLIGHT_FOREST_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_MOSSLIGHT_FOREST_V01.glb",
    "contentHash": "5341c851ddf8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_STARLIGHT_ARCADE_V01": {
    "assetId": "PIKU_ENV_STARLIGHT_ARCADE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_STARLIGHT_ARCADE_V01.glb",
    "contentHash": "bb07218795b0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_SUNBEAM_PARK_V01": {
    "assetId": "PIKU_ENV_SUNBEAM_PARK_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_SUNBEAM_PARK_V01.glb",
    "contentHash": "19e582d00a7b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_TIDEGLASS_BEACH_V01": {
    "assetId": "PIKU_ENV_TIDEGLASS_BEACH_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_TIDEGLASS_BEACH_V01.glb",
    "contentHash": "7648bb08f209",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ENV_WHISKER_CAFE_V01": {
    "assetId": "PIKU_ENV_WHISKER_CAFE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ENV_WHISKER_CAFE_V01.glb",
    "contentHash": "f145fcd7b721",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_BERRY_PIE_V01": {
    "assetId": "PIKU_FOOD_BERRY_PIE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_BERRY_PIE_V01.glb",
    "contentHash": "ba24a273e9ab",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_CUPCAKE_V01": {
    "assetId": "PIKU_FOOD_CUPCAKE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_CUPCAKE_V01.glb",
    "contentHash": "88920632b5e8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_DONUT_V01": {
    "assetId": "PIKU_FOOD_DONUT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_DONUT_V01.glb",
    "contentHash": "81e61c51bfc6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_HONEY_APPLE_V01": {
    "assetId": "PIKU_FOOD_HONEY_APPLE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_HONEY_APPLE_V01.glb",
    "contentHash": "84ece048fc91",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_PANCAKE_STACK_V01": {
    "assetId": "PIKU_FOOD_PANCAKE_STACK_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_PANCAKE_STACK_V01.glb",
    "contentHash": "502e7ab0fa39",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_RAMEN_BOWL_V01": {
    "assetId": "PIKU_FOOD_RAMEN_BOWL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_RAMEN_BOWL_V01.glb",
    "contentHash": "c998e948d938",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FOOD_SMOOTHIE_V01": {
    "assetId": "PIKU_FOOD_SMOOTHIE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_FOOD_SMOOTHIE_V01.glb",
    "contentHash": "ce73cf1ba12d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_ARCTIC_BED_V01": {
    "assetId": "PIKU_FURN_ARCTIC_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_ARCTIC_BED_V01.glb",
    "contentHash": "392d9356c7f1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_ARCTIC_RUG_V01": {
    "assetId": "PIKU_FURN_ARCTIC_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_ARCTIC_RUG_V01.glb",
    "contentHash": "8b02fee2daaa",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_BOOKSHELF_V01": {
    "assetId": "PIKU_FURN_BOOKSHELF_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_BOOKSHELF_V01.glb",
    "contentHash": "53aeeb56898c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_CLOUD_BED_V01": {
    "assetId": "PIKU_FURN_CLOUD_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_CLOUD_BED_V01.glb",
    "contentHash": "1a2865a35dc0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_CLOUD_RUG_V01": {
    "assetId": "PIKU_FURN_CLOUD_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_CLOUD_RUG_V01.glb",
    "contentHash": "ad17a0991f34",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_CORAL_BED_V01": {
    "assetId": "PIKU_FURN_CORAL_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_CORAL_BED_V01.glb",
    "contentHash": "5d9be61c140d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_CORAL_RUG_V01": {
    "assetId": "PIKU_FURN_CORAL_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_CORAL_RUG_V01.glb",
    "contentHash": "43e48ddfde20",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_COSMIC_BED_V01": {
    "assetId": "PIKU_FURN_COSMIC_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_COSMIC_BED_V01.glb",
    "contentHash": "0519d5c7f0d0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_COSMIC_RUG_V01": {
    "assetId": "PIKU_FURN_COSMIC_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_COSMIC_RUG_V01.glb",
    "contentHash": "d87db3f6361f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_COZY_ARMCHAIR_V01": {
    "assetId": "PIKU_FURN_COZY_ARMCHAIR_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_COZY_ARMCHAIR_V01.glb",
    "contentHash": "62bc3a851b70",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_DINING_TABLE_V01": {
    "assetId": "PIKU_FURN_DINING_TABLE_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_DINING_TABLE_V01.glb",
    "contentHash": "6c71c19ae4aa",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_EMBER_BED_V01": {
    "assetId": "PIKU_FURN_EMBER_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_EMBER_BED_V01.glb",
    "contentHash": "9fe1ee83f268",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_EMBER_RUG_V01": {
    "assetId": "PIKU_FURN_EMBER_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_EMBER_RUG_V01.glb",
    "contentHash": "5dd63366184c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_EMERALD_BED_V01": {
    "assetId": "PIKU_FURN_EMERALD_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_EMERALD_BED_V01.glb",
    "contentHash": "a7237ef12197",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_EMERALD_RUG_V01": {
    "assetId": "PIKU_FURN_EMERALD_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_EMERALD_RUG_V01.glb",
    "contentHash": "ebfad5c57890",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_FEED_BOWL_V01": {
    "assetId": "PIKU_FURN_FEED_BOWL_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_FEED_BOWL_V01.glb",
    "contentHash": "cf00eb28cd7b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_FLOOR_CUSHION_V01": {
    "assetId": "PIKU_FURN_FLOOR_CUSHION_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_FLOOR_CUSHION_V01.glb",
    "contentHash": "90c2d75e6f1e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_FROST_BED_V01": {
    "assetId": "PIKU_FURN_FROST_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_FROST_BED_V01.glb",
    "contentHash": "d43abe8d23a9",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_FROST_RUG_V01": {
    "assetId": "PIKU_FURN_FROST_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_FROST_RUG_V01.glb",
    "contentHash": "0df8dd2b7d38",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_HONEY_BED_V01": {
    "assetId": "PIKU_FURN_HONEY_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_HONEY_BED_V01.glb",
    "contentHash": "fb2b7276c544",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_HONEY_RUG_V01": {
    "assetId": "PIKU_FURN_HONEY_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_HONEY_RUG_V01.glb",
    "contentHash": "ca3c9b55859b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_MOONSTONE_LAMP_V01": {
    "assetId": "PIKU_FURN_MOONSTONE_LAMP_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_MOONSTONE_LAMP_V01.glb",
    "contentHash": "52fb60b8bde8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_MOSS_BED_V01": {
    "assetId": "PIKU_FURN_MOSS_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_MOSS_BED_V01.glb",
    "contentHash": "5ee37ddf717c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_MOSS_RUG_V01": {
    "assetId": "PIKU_FURN_MOSS_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_MOSS_RUG_V01.glb",
    "contentHash": "0abc08eb4300",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_PET_BED_V01": {
    "assetId": "PIKU_FURN_PET_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_PET_BED_V01.glb",
    "contentHash": "2b07af110c4a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_POTTED_FERN_V01": {
    "assetId": "PIKU_FURN_POTTED_FERN_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_POTTED_FERN_V01.glb",
    "contentHash": "264d168ac1e0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_ROYAL_PET_BED_V01": {
    "assetId": "PIKU_FURN_ROYAL_PET_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_ROYAL_PET_BED_V01.glb",
    "contentHash": "ddb620afc807",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_RUNE_BED_V01": {
    "assetId": "PIKU_FURN_RUNE_BED_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_RUNE_BED_V01.glb",
    "contentHash": "c2c1df93a166",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_RUNE_RUG_V01": {
    "assetId": "PIKU_FURN_RUNE_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_RUNE_RUG_V01.glb",
    "contentHash": "bec1dda0756f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_STARLIGHT_RUG_V01": {
    "assetId": "PIKU_FURN_STARLIGHT_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_STARLIGHT_RUG_V01.glb",
    "contentHash": "1b320b6a028d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_TROPHY_SHELF_V01": {
    "assetId": "PIKU_FURN_TROPHY_SHELF_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_TROPHY_SHELF_V01.glb",
    "contentHash": "db562723e3d3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_VELVET_ARMCHAIR_V01": {
    "assetId": "PIKU_FURN_VELVET_ARMCHAIR_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_VELVET_ARMCHAIR_V01.glb",
    "contentHash": "b1efd39bf0c0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_WALL_CLOCK_V01": {
    "assetId": "PIKU_FURN_WALL_CLOCK_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WALL_CLOCK_V01.glb",
    "contentHash": "e8fe65cc9c8e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_WARDROBE_V01": {
    "assetId": "PIKU_FURN_WARDROBE_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WARDROBE_V01.glb",
    "contentHash": "3147e247703a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_WARM_LAMP_V01": {
    "assetId": "PIKU_FURN_WARM_LAMP_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WARM_LAMP_V01.glb",
    "contentHash": "1b20dfb37624",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_FURN_WOVEN_RUG_V01": {
    "assetId": "PIKU_FURN_WOVEN_RUG_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_WOVEN_RUG_V01.glb",
    "contentHash": "5c9aaec20e5c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "cushion",
      "color": "#c8a98a",
      "scale": [
        0.9,
        0.6,
        0.9
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_BASEBALL_CAP_V01": {
    "assetId": "PIKU_HEAD_BASEBALL_CAP_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_BASEBALL_CAP_V01.glb",
    "contentHash": "66cd2a0317eb",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_BASEBALL_CAP_V01_FITTED": {
    "assetId": "PIKU_HEAD_BASEBALL_CAP_V01_FITTED",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_BASEBALL_CAP_V01_FITTED.glb",
    "contentHash": "b9641e13ad1c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_BUCKET_HAT_V01": {
    "assetId": "PIKU_HEAD_BUCKET_HAT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_BUCKET_HAT_V01.glb",
    "contentHash": "b9a7962e2ebf",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_COZY_BEANIE_V01": {
    "assetId": "PIKU_HEAD_COZY_BEANIE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_COZY_BEANIE_V01.glb",
    "contentHash": "8886851d678c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_COZY_BERET_V01": {
    "assetId": "PIKU_HEAD_COZY_BERET_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_COZY_BERET_V01.glb",
    "contentHash": "3b45ffb7e7c0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_EXPLORER_HAT_V01": {
    "assetId": "PIKU_HEAD_EXPLORER_HAT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_EXPLORER_HAT_V01.glb",
    "contentHash": "a777bc3c367c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_FLOWER_CROWN_V01": {
    "assetId": "PIKU_HEAD_FLOWER_CROWN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_FLOWER_CROWN_V01.glb",
    "contentHash": "aebfb284c6ec",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_STAR_CROWN_V01": {
    "assetId": "PIKU_HEAD_STAR_CROWN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_STAR_CROWN_V01.glb",
    "contentHash": "920ea72710d3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HEAD_WIZARD_HAT_V01": {
    "assetId": "PIKU_HEAD_WIZARD_HAT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_HEAD_WIZARD_HAT_V01.glb",
    "contentHash": "e8ab72343e69",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_CORAL_COVE_V01": {
    "assetId": "PIKU_HOME_CORAL_COVE_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_CORAL_COVE_V01.glb",
    "contentHash": "a32aff00ddc3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_EMBER_HEARTH_V01": {
    "assetId": "PIKU_HOME_EMBER_HEARTH_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_EMBER_HEARTH_V01.glb",
    "contentHash": "b09b98d8c999",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_EMERALD_HOLLOW_V01": {
    "assetId": "PIKU_HOME_EMERALD_HOLLOW_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_EMERALD_HOLLOW_V01.glb",
    "contentHash": "18f86f195f7c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FROST_CHALET_V01": {
    "assetId": "PIKU_HOME_FROST_CHALET_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FROST_CHALET_V01.glb",
    "contentHash": "55630f3e4836",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_ANCIENT_GRIFFIN_V01": {
    "assetId": "PIKU_HOME_FURN_ANCIENT_GRIFFIN_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_ANCIENT_GRIFFIN_V01.glb",
    "contentHash": "bc90b14c79b4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_CLOUD_PUP_V01": {
    "assetId": "PIKU_HOME_FURN_CLOUD_PUP_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_CLOUD_PUP_V01.glb",
    "contentHash": "5b2ce6f51f42",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_DIAMOND_FOX_V01": {
    "assetId": "PIKU_HOME_FURN_DIAMOND_FOX_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_DIAMOND_FOX_V01.glb",
    "contentHash": "05c9e1f48ea1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_DRAGON_LAVA_V01": {
    "assetId": "PIKU_HOME_FURN_DRAGON_LAVA_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_DRAGON_LAVA_V01.glb",
    "contentHash": "73293c07446e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_EASTER_BUNNY_V01": {
    "assetId": "PIKU_HOME_FURN_EASTER_BUNNY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_EASTER_BUNNY_V01.glb",
    "contentHash": "f5a2c0e07b1a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_ELF_FAWN_V01": {
    "assetId": "PIKU_HOME_FURN_ELF_FAWN_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_ELF_FAWN_V01.glb",
    "contentHash": "3a7a3e50bda7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_GALAXY_CAT_V01": {
    "assetId": "PIKU_HOME_FURN_GALAXY_CAT_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_GALAXY_CAT_V01.glb",
    "contentHash": "75a9db4d21e4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_HONEY_PANDA_V01": {
    "assetId": "PIKU_HOME_FURN_HONEY_PANDA_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_HONEY_PANDA_V01.glb",
    "contentHash": "2e81097f8317",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_MOSS_BEAR_V01": {
    "assetId": "PIKU_HOME_FURN_MOSS_BEAR_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_MOSS_BEAR_V01.glb",
    "contentHash": "b4d785365899",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_MYTHICAL_UNICORN_V01": {
    "assetId": "PIKU_HOME_FURN_MYTHICAL_UNICORN_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_MYTHICAL_UNICORN_V01.glb",
    "contentHash": "ef9ea285164b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_OCEAN_OTTER_V01": {
    "assetId": "PIKU_HOME_FURN_OCEAN_OTTER_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_OCEAN_OTTER_V01.glb",
    "contentHash": "8f82030ffba9",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_FURN_YETI_SNOW_V01": {
    "assetId": "PIKU_HOME_FURN_YETI_SNOW_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_FURN_YETI_SNOW_V01.glb",
    "contentHash": "6a1347acd1b8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_GLACIER_CABIN_V01": {
    "assetId": "PIKU_HOME_GLACIER_CABIN_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_GLACIER_CABIN_V01.glb",
    "contentHash": "5bad5b3bb195",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_HONEYCOMB_LOFT_V01": {
    "assetId": "PIKU_HOME_HONEYCOMB_LOFT_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_HONEYCOMB_LOFT_V01.glb",
    "contentHash": "e7262b607ed9",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_MIDNIGHT_OBSERVATORY_V01": {
    "assetId": "PIKU_HOME_MIDNIGHT_OBSERVATORY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_MIDNIGHT_OBSERVATORY_V01.glb",
    "contentHash": "ace6ac67545d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_RUNE_STUDY_V01": {
    "assetId": "PIKU_HOME_RUNE_STUDY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_RUNE_STUDY_V01.glb",
    "contentHash": "481c7a53287d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_SANCTUARY_ROOM_V01": {
    "assetId": "PIKU_HOME_SANCTUARY_ROOM_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_SANCTUARY_ROOM_V01.glb",
    "contentHash": "1a053155590e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_SKYCLOUD_LOFT_V01": {
    "assetId": "PIKU_HOME_SKYCLOUD_LOFT_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_SKYCLOUD_LOFT_V01.glb",
    "contentHash": "422ab1af1dcd",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_STARLIGHT_PALACE_V01": {
    "assetId": "PIKU_HOME_STARLIGHT_PALACE_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_STARLIGHT_PALACE_V01.glb",
    "contentHash": "8270e5d148d3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_HOME_TOADSTOOL_DEN_V01": {
    "assetId": "PIKU_HOME_TOADSTOOL_DEN_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_TOADSTOOL_DEN_V01.glb",
    "contentHash": "abf3d593b161",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "room",
      "color": "#ebe2d2",
      "scale": [
        4.0,
        2.5,
        4.0
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_APPLE_V01": {
    "assetId": "PIKU_ITEM_APPLE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_APPLE_V01.glb",
    "contentHash": "37b614ac8b24",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_BACKPACK_V01": {
    "assetId": "PIKU_ITEM_BACKPACK_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_BACKPACK_V01.glb",
    "contentHash": "2ba2382497b4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_BELL_V01": {
    "assetId": "PIKU_ITEM_BELL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_BELL_V01.glb",
    "contentHash": "65e98fdfd105",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_BOOK_V01": {
    "assetId": "PIKU_ITEM_BOOK_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_BOOK_V01.glb",
    "contentHash": "87cd778d32db",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_CAMERA_V01": {
    "assetId": "PIKU_ITEM_CAMERA_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_CAMERA_V01.glb",
    "contentHash": "3d39e3c09ff8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_COMPASS_V01": {
    "assetId": "PIKU_ITEM_COMPASS_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_COMPASS_V01.glb",
    "contentHash": "1c437e1e4f8f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_CROISSANT_V01": {
    "assetId": "PIKU_ITEM_CROISSANT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_CROISSANT_V01.glb",
    "contentHash": "1de5e8d47712",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_CROWN_MINI_V01": {
    "assetId": "PIKU_ITEM_CROWN_MINI_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_CROWN_MINI_V01.glb",
    "contentHash": "2c401f291939",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_DIAMOND_V01": {
    "assetId": "PIKU_ITEM_DIAMOND_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_DIAMOND_V01.glb",
    "contentHash": "d7dda9e9f751",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_FOUNTAIN_PEN_V01": {
    "assetId": "PIKU_ITEM_FOUNTAIN_PEN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_FOUNTAIN_PEN_V01.glb",
    "contentHash": "8989cca277de",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_GIFT_BOX_V01": {
    "assetId": "PIKU_ITEM_GIFT_BOX_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_GIFT_BOX_V01.glb",
    "contentHash": "97e84ca0dc6f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_GOLD_COIN_V01": {
    "assetId": "PIKU_ITEM_GOLD_COIN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_GOLD_COIN_V01.glb",
    "contentHash": "e3bed43aecf0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_GOLD_KEY_V01": {
    "assetId": "PIKU_ITEM_GOLD_KEY_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_GOLD_KEY_V01.glb",
    "contentHash": "10bd63c67e22",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_HEADPHONES_V01": {
    "assetId": "PIKU_ITEM_HEADPHONES_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_HEADPHONES_V01.glb",
    "contentHash": "001960a5da04",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_LANTERN_V01": {
    "assetId": "PIKU_ITEM_LANTERN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_LANTERN_V01.glb",
    "contentHash": "9e0d1fc1d985",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_MUG_V01": {
    "assetId": "PIKU_ITEM_MUG_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_MUG_V01.glb",
    "contentHash": "a0f432b0d9c8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_PAINTBRUSH_V01": {
    "assetId": "PIKU_ITEM_PAINTBRUSH_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_PAINTBRUSH_V01.glb",
    "contentHash": "3e0928d07f93",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_POTION_V01": {
    "assetId": "PIKU_ITEM_POTION_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_POTION_V01.glb",
    "contentHash": "fb3d5eed18d1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_RUBY_RING_V01": {
    "assetId": "PIKU_ITEM_RUBY_RING_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_RUBY_RING_V01.glb",
    "contentHash": "1b3383099172",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_SCROLL_V01": {
    "assetId": "PIKU_ITEM_SCROLL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_SCROLL_V01.glb",
    "contentHash": "f2a9a552b51c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_SEASHELL_V01": {
    "assetId": "PIKU_ITEM_SEASHELL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_SEASHELL_V01.glb",
    "contentHash": "987ac00d2515",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_SUNGLASSES_V01": {
    "assetId": "PIKU_ITEM_SUNGLASSES_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_SUNGLASSES_V01.glb",
    "contentHash": "5ba18cac9c41",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_TELESCOPE_V01": {
    "assetId": "PIKU_ITEM_TELESCOPE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_TELESCOPE_V01.glb",
    "contentHash": "87fc211156e5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_ITEM_WRISTWATCH_V01": {
    "assetId": "PIKU_ITEM_WRISTWATCH_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_ITEM_WRISTWATCH_V01.glb",
    "contentHash": "565766b74eef",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_ARTIST_SATCHEL_V01": {
    "assetId": "PIKU_KIT_ARTIST_SATCHEL_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_ARTIST_SATCHEL_V01.glb",
    "contentHash": "2efe945ed09c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_BEACH_SHOVEL_V01": {
    "assetId": "PIKU_KIT_BEACH_SHOVEL_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_BEACH_SHOVEL_V01.glb",
    "contentHash": "3e5466627d61",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_BEACH_UMBRELLA_V01": {
    "assetId": "PIKU_KIT_BEACH_UMBRELLA_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_BEACH_UMBRELLA_V01.glb",
    "contentHash": "b5fd9acf2fbd",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_BRASS_LANTERN_V01": {
    "assetId": "PIKU_KIT_BRASS_LANTERN_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_BRASS_LANTERN_V01.glb",
    "contentHash": "8e49a80c2851",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_BRASS_SPYGLASS_V01": {
    "assetId": "PIKU_KIT_BRASS_SPYGLASS_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_BRASS_SPYGLASS_V01.glb",
    "contentHash": "b81aa5067bd4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_CAMPING_TENT_V01": {
    "assetId": "PIKU_KIT_CAMPING_TENT_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_CAMPING_TENT_V01.glb",
    "contentHash": "20e863245885",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_EXPLORER_COMPASS_V01": {
    "assetId": "PIKU_KIT_EXPLORER_COMPASS_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_EXPLORER_COMPASS_V01.glb",
    "contentHash": "f77c258aeb6b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_EXPLORER_PACK_V01": {
    "assetId": "PIKU_KIT_EXPLORER_PACK_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_EXPLORER_PACK_V01.glb",
    "contentHash": "27f6f89802b9",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_FIELD_CAMERA_V01": {
    "assetId": "PIKU_KIT_FIELD_CAMERA_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_FIELD_CAMERA_V01.glb",
    "contentHash": "67ad1fabac0b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_MAGNIFYING_GLASS_V01": {
    "assetId": "PIKU_KIT_MAGNIFYING_GLASS_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_MAGNIFYING_GLASS_V01.glb",
    "contentHash": "3aca296a32cb",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_PICNIC_BASKET_V01": {
    "assetId": "PIKU_KIT_PICNIC_BASKET_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_PICNIC_BASKET_V01.glb",
    "contentHash": "e774a1c514c5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_PICNIC_BLANKET_V01": {
    "assetId": "PIKU_KIT_PICNIC_BLANKET_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_PICNIC_BLANKET_V01.glb",
    "contentHash": "4117362fc780",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_SHELL_BASKET_V01": {
    "assetId": "PIKU_KIT_SHELL_BASKET_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_SHELL_BASKET_V01.glb",
    "contentHash": "847a61604bb7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_SKETCHBOOK_V01": {
    "assetId": "PIKU_KIT_SKETCHBOOK_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_SKETCHBOOK_V01.glb",
    "contentHash": "527152bf6cec",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_SPECIMEN_JAR_V01": {
    "assetId": "PIKU_KIT_SPECIMEN_JAR_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_SPECIMEN_JAR_V01.glb",
    "contentHash": "e30ebb7b4e0b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_KIT_THERMOS_V01": {
    "assetId": "PIKU_KIT_THERMOS_V01",
    "version": "1.0.0",
    "type": "accessory",
    "url": "/models/PIKU_KIT_THERMOS_V01.glb",
    "contentHash": "9e8f87de4818",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_back"
    ],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "backpack_box",
      "color": "#5c7f67",
      "scale": [
        0.38,
        0.45,
        0.25
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_BOTTOMS_V01.glb",
    "contentHash": "a0c8f26aa87c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_CAP_V01": {
    "assetId": "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_CAP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_CAP_V01.glb",
    "contentHash": "4f03432c7980",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_FULL_V01": {
    "assetId": "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_FULL_V01.glb",
    "contentHash": "0f8abb0d4f59",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_TOP_V01": {
    "assetId": "PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_TOP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ANCIENT_GRIFFIN_SCHOLAR_TOP_V01.glb",
    "contentHash": "9087eb64404d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_BOTTOMS_V01.glb",
    "contentHash": "89ada9909852",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_FULL_V01": {
    "assetId": "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_FULL_V01.glb",
    "contentHash": "8801b89e9c9b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_HAT_V01": {
    "assetId": "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_HAT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_HAT_V01.glb",
    "contentHash": "bd54cb3497d0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_SHIRT_V01": {
    "assetId": "PIKU_OUTFIT_CLOUD_PUP_PAJAMA_SHIRT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_CLOUD_PUP_PAJAMA_SHIRT_V01.glb",
    "contentHash": "e12a9dc4244c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DIAMOND_FOX_WINTER_BEANIE_V01": {
    "assetId": "PIKU_OUTFIT_DIAMOND_FOX_WINTER_BEANIE_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_BEANIE_V01.glb",
    "contentHash": "6d42e14b1907",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DIAMOND_FOX_WINTER_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_DIAMOND_FOX_WINTER_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_BOTTOMS_V01.glb",
    "contentHash": "b903817f4d14",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DIAMOND_FOX_WINTER_FULL_V01": {
    "assetId": "PIKU_OUTFIT_DIAMOND_FOX_WINTER_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_FULL_V01.glb",
    "contentHash": "123ae2c7472e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DIAMOND_FOX_WINTER_SWEATER_V01": {
    "assetId": "PIKU_OUTFIT_DIAMOND_FOX_WINTER_SWEATER_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DIAMOND_FOX_WINTER_SWEATER_V01.glb",
    "contentHash": "be5ee6b53a89",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_BOTTOMS_V01.glb",
    "contentHash": "6301c8942c5e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_FULL_V01": {
    "assetId": "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_FULL_V01.glb",
    "contentHash": "64e3f7a3ba9b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_HAT_V01": {
    "assetId": "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_HAT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_HAT_V01.glb",
    "contentHash": "12c507438258",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_JACKET_V01": {
    "assetId": "PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_JACKET_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_DRAGON_LAVA_EXPLORER_JACKET_V01.glb",
    "contentHash": "2ffa10d47c8a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_EASTER_BUNNY_STREET_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_EASTER_BUNNY_STREET_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_BOTTOMS_V01.glb",
    "contentHash": "e68757b6e6ff",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_EASTER_BUNNY_STREET_CAP_V01": {
    "assetId": "PIKU_OUTFIT_EASTER_BUNNY_STREET_CAP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_CAP_V01.glb",
    "contentHash": "a6d2da0b52f6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01": {
    "assetId": "PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01.glb",
    "contentHash": "754436543dc8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_EASTER_BUNNY_STREET_HOODIE_V01": {
    "assetId": "PIKU_OUTFIT_EASTER_BUNNY_STREET_HOODIE_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_EASTER_BUNNY_STREET_HOODIE_V01.glb",
    "contentHash": "4e8aac4c0e21",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ELF_FAWN_RANGER_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_ELF_FAWN_RANGER_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ELF_FAWN_RANGER_BOTTOMS_V01.glb",
    "contentHash": "9ef8c9bbb542",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ELF_FAWN_RANGER_CROWN_V01": {
    "assetId": "PIKU_OUTFIT_ELF_FAWN_RANGER_CROWN_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ELF_FAWN_RANGER_CROWN_V01.glb",
    "contentHash": "c3abb40e36a5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ELF_FAWN_RANGER_FULL_V01": {
    "assetId": "PIKU_OUTFIT_ELF_FAWN_RANGER_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ELF_FAWN_RANGER_FULL_V01.glb",
    "contentHash": "eb5eff756cf4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_ELF_FAWN_RANGER_TUNIC_V01": {
    "assetId": "PIKU_OUTFIT_ELF_FAWN_RANGER_TUNIC_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_ELF_FAWN_RANGER_TUNIC_V01.glb",
    "contentHash": "d2886d762a75",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_GALAXY_CAT_WIZARD_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_GALAXY_CAT_WIZARD_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_BOTTOMS_V01.glb",
    "contentHash": "aa320d123ae6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_GALAXY_CAT_WIZARD_FULL_V01": {
    "assetId": "PIKU_OUTFIT_GALAXY_CAT_WIZARD_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_FULL_V01.glb",
    "contentHash": "c3e0aa083e59",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_GALAXY_CAT_WIZARD_HAT_V01": {
    "assetId": "PIKU_OUTFIT_GALAXY_CAT_WIZARD_HAT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_HAT_V01.glb",
    "contentHash": "2c66c2ea2e10",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_GALAXY_CAT_WIZARD_TUNIC_V01": {
    "assetId": "PIKU_OUTFIT_GALAXY_CAT_WIZARD_TUNIC_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_GALAXY_CAT_WIZARD_TUNIC_V01.glb",
    "contentHash": "829b3a289b03",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_HONEY_PANDA_BAKERY_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_HONEY_PANDA_BAKERY_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_BOTTOMS_V01.glb",
    "contentHash": "3196b1ea7073",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_HONEY_PANDA_BAKERY_FULL_V01": {
    "assetId": "PIKU_OUTFIT_HONEY_PANDA_BAKERY_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_FULL_V01.glb",
    "contentHash": "f068c618bae3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_HONEY_PANDA_BAKERY_HAT_V01": {
    "assetId": "PIKU_OUTFIT_HONEY_PANDA_BAKERY_HAT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_HAT_V01.glb",
    "contentHash": "65f14e75bb58",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_HONEY_PANDA_BAKERY_TOP_V01": {
    "assetId": "PIKU_OUTFIT_HONEY_PANDA_BAKERY_TOP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_HONEY_PANDA_BAKERY_TOP_V01.glb",
    "contentHash": "92fd08ea1745",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MOSS_BEAR_SCOUT_BERET_V01": {
    "assetId": "PIKU_OUTFIT_MOSS_BEAR_SCOUT_BERET_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_BERET_V01.glb",
    "contentHash": "02a792329fcc",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MOSS_BEAR_SCOUT_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_MOSS_BEAR_SCOUT_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_BOTTOMS_V01.glb",
    "contentHash": "98dce33c689d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MOSS_BEAR_SCOUT_FULL_V01": {
    "assetId": "PIKU_OUTFIT_MOSS_BEAR_SCOUT_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_FULL_V01.glb",
    "contentHash": "237c2b1ff2c7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MOSS_BEAR_SCOUT_JACKET_V01": {
    "assetId": "PIKU_OUTFIT_MOSS_BEAR_SCOUT_JACKET_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MOSS_BEAR_SCOUT_JACKET_V01.glb",
    "contentHash": "b3c9a6dbdf7a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_BOTTOMS_V01.glb",
    "contentHash": "d90bebc8e217",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_CROWN_V01": {
    "assetId": "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_CROWN_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_CROWN_V01.glb",
    "contentHash": "9c6817046ad2",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01": {
    "assetId": "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01.glb",
    "contentHash": "73b033af691a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_JACKET_V01": {
    "assetId": "PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_JACKET_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_JACKET_V01.glb",
    "contentHash": "831cbbd301a5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_BOTTOMS_V01.glb",
    "contentHash": "d077202e0fee",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_CAP_V01": {
    "assetId": "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_CAP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_CAP_V01.glb",
    "contentHash": "e038db5e9332",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_FULL_V01": {
    "assetId": "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_FULL_V01.glb",
    "contentHash": "e57658a4cbd8",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_TOP_V01": {
    "assetId": "PIKU_OUTFIT_OCEAN_OTTER_SAILOR_TOP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_OCEAN_OTTER_SAILOR_TOP_V01.glb",
    "contentHash": "11bd142e2651",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#d49a5a",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_YETI_SNOW_PARKA_BOTTOMS_V01": {
    "assetId": "PIKU_OUTFIT_YETI_SNOW_PARKA_BOTTOMS_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_YETI_SNOW_PARKA_BOTTOMS_V01.glb",
    "contentHash": "c5e0f7f60be6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#58a6d8",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_YETI_SNOW_PARKA_FULL_V01": {
    "assetId": "PIKU_OUTFIT_YETI_SNOW_PARKA_FULL_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_YETI_SNOW_PARKA_FULL_V01.glb",
    "contentHash": "56b9f2b7ae31",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#58a6d8",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_YETI_SNOW_PARKA_HAT_V01": {
    "assetId": "PIKU_OUTFIT_YETI_SNOW_PARKA_HAT_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_YETI_SNOW_PARKA_HAT_V01.glb",
    "contentHash": "cb44bace071b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#58a6d8",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_OUTFIT_YETI_SNOW_PARKA_TOP_V01": {
    "assetId": "PIKU_OUTFIT_YETI_SNOW_PARKA_TOP_V01",
    "version": "1.0.0",
    "type": "clothing",
    "url": "/models/PIKU_OUTFIT_YETI_SNOW_PARKA_TOP_V01.glb",
    "contentHash": "b479bad8db06",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [
      "piku_biped_v1"
    ],
    "attachmentPoints": [
      "socket_head"
    ],
    "supportedAnimations": [
      "idle",
      "walk",
      "run",
      "eat",
      "sleep",
      "play",
      "greet",
      "celebrate",
      "curious_reaction",
      "sad_reaction",
      "surprised_reaction"
    ],
    "placeholderGeometry": {
      "shape": "hat_cone",
      "color": "#58a6d8",
      "scale": [
        0.45,
        0.35,
        0.45
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_PROP_FANTASY_DIARY_V01": {
    "assetId": "PIKU_PROP_FANTASY_DIARY_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_PROP_FANTASY_DIARY_V01.glb",
    "contentHash": "722e03a1e087",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_SOCIAL_CAMPFIRE_V01": {
    "assetId": "PIKU_SOCIAL_CAMPFIRE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SOCIAL_CAMPFIRE_V01.glb",
    "contentHash": "6e993e34323a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_SOCIAL_NOTICEBOARD_V01": {
    "assetId": "PIKU_SOCIAL_NOTICEBOARD_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SOCIAL_NOTICEBOARD_V01.glb",
    "contentHash": "27b769375433",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_SOCIAL_PHOTOBOOTH_V01": {
    "assetId": "PIKU_SOCIAL_PHOTOBOOTH_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SOCIAL_PHOTOBOOTH_V01.glb",
    "contentHash": "59e0d23c9e80",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_TOY_BOUNCY_BALL_V01": {
    "assetId": "PIKU_TOY_BOUNCY_BALL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_TOY_BOUNCY_BALL_V01.glb",
    "contentHash": "9a94e0e2c9e5",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_TOY_BUBBLE_WAND_V01": {
    "assetId": "PIKU_TOY_BUBBLE_WAND_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_TOY_BUBBLE_WAND_V01.glb",
    "contentHash": "44f3e81daab6",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_TOY_PLUSH_TEDDY_V01": {
    "assetId": "PIKU_TOY_PLUSH_TEDDY_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_TOY_PLUSH_TEDDY_V01.glb",
    "contentHash": "74a46360a03c",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_TOY_WOODEN_DRUM_V01": {
    "assetId": "PIKU_TOY_WOODEN_DRUM_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_TOY_WOODEN_DRUM_V01.glb",
    "contentHash": "67dbaca90cde",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_VEH_BALLOON_V01": {
    "assetId": "PIKU_VEH_BALLOON_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_VEH_BALLOON_V01.glb",
    "contentHash": "096db700d976",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_VEH_ROWBOAT_V01": {
    "assetId": "PIKU_VEH_ROWBOAT_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_VEH_ROWBOAT_V01.glb",
    "contentHash": "2e8cc229afa0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_VEH_SCOOTER_V01": {
    "assetId": "PIKU_VEH_SCOOTER_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_VEH_SCOOTER_V01.glb",
    "contentHash": "a7d5cfba4e5f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#f2c763",
      "scale": [
        0.4,
        0.4,
        0.4
      ]
    },
    "publicationStatus": "published"
  },
  "PIKU_WORLD_HOTSPRINGS_V01": {
    "assetId": "PIKU_WORLD_HOTSPRINGS_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_WORLD_HOTSPRINGS_V01.glb",
    "contentHash": "04347df763cf",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#dff3ff", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_WORLD_CRYSTAL_CAVE_V01": {
    "assetId": "PIKU_WORLD_CRYSTAL_CAVE_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_WORLD_CRYSTAL_CAVE_V01.glb",
    "contentHash": "4260c4bc8717",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#3d2f66", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_WORLD_FLOATING_RUINS_V01": {
    "assetId": "PIKU_WORLD_FLOATING_RUINS_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_WORLD_FLOATING_RUINS_V01.glb",
    "contentHash": "36817b82782f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#efe4cc", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_WORLD_BAKERY_V01": {
    "assetId": "PIKU_WORLD_BAKERY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_WORLD_BAKERY_V01.glb",
    "contentHash": "9899c53300d0",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#f6d8b4", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_WORLD_OBSERVATORY_V01": {
    "assetId": "PIKU_WORLD_OBSERVATORY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_WORLD_OBSERVATORY_V01.glb",
    "contentHash": "9629c27e72c1",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#2f3963", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_SEASON_SPRING_EASTER_V01": {
    "assetId": "PIKU_SEASON_SPRING_EASTER_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SEASON_SPRING_EASTER_V01.glb",
    "contentHash": "c369b01b759e",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#ffbfd5", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_SEASON_SUMMER_V01": {
    "assetId": "PIKU_SEASON_SUMMER_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SEASON_SUMMER_V01.glb",
    "contentHash": "f60725d32d1a",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#ffcf66", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_SEASON_AUTUMN_V01": {
    "assetId": "PIKU_SEASON_AUTUMN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SEASON_AUTUMN_V01.glb",
    "contentHash": "f47f319611f7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#ef7c2c", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_SEASON_WINTER_V01": {
    "assetId": "PIKU_SEASON_WINTER_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SEASON_WINTER_V01.glb",
    "contentHash": "4fb40d47381b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#bfe7ff", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_SEASON_VALENTINE_V01": {
    "assetId": "PIKU_SEASON_VALENTINE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_SEASON_VALENTINE_V01.glb",
    "contentHash": "a48b1df4415d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#f66a90", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_HOME_YARD_V01": {
    "assetId": "PIKU_HOME_YARD_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_HOME_YARD_V01.glb",
    "contentHash": "373a2affce9f",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "room", "color": "#82cc58", "scale": [1, 1, 1] },
    "publicationStatus": "published"
  },
  "PIKU_FURN_DISPLAY_PEDESTAL_V01": {
    "assetId": "PIKU_FURN_DISPLAY_PEDESTAL_V01",
    "version": "1.0.0",
    "type": "furniture",
    "url": "/models/PIKU_FURN_DISPLAY_PEDESTAL_V01.glb",
    "contentHash": "9f4ad33752f4",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#b4703c", "scale": [0.7, 0.9, 0.7] },
    "publicationStatus": "published"
  },
  "PIKU_CRAFT_FRIENDSHIP_CHARM_V01": {
    "assetId": "PIKU_CRAFT_FRIENDSHIP_CHARM_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_CRAFT_FRIENDSHIP_CHARM_V01.glb",
    "contentHash": "craft_charm_v01",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#f26b9a", "scale": [0.4, 0.5, 0.4] },
    "publicationStatus": "published"
  },
  "PIKU_CRAFT_APPLE_TART_V01": {
    "assetId": "PIKU_CRAFT_APPLE_TART_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_CRAFT_APPLE_TART_V01.glb",
    "contentHash": "craft_tart_v01",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#e07a32", "scale": [0.5, 0.25, 0.5] },
    "publicationStatus": "published"
  },
  "PIKU_CRAFT_FOREST_COCOA_V01": {
    "assetId": "PIKU_CRAFT_FOREST_COCOA_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_CRAFT_FOREST_COCOA_V01.glb",
    "contentHash": "craft_cocoa_v01",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#8b4b2a", "scale": [0.4, 0.45, 0.4] },
    "publicationStatus": "published"
  },
  "PIKU_CRAFT_STARLIGHT_ELIXIR_V01": {
    "assetId": "PIKU_CRAFT_STARLIGHT_ELIXIR_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb",
    "contentHash": "craft_elixir_v01",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": { "shape": "prop_sphere", "color": "#f4b932", "scale": [0.4, 0.5, 0.4] },
    "publicationStatus": "published"
  },
  "PIKU_BLDG_BOX_POST_V01": {
    "assetId": "PIKU_BLDG_BOX_POST_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_BLDG_BOX_POST_V01.glb",
    "contentHash": "af3194c4868b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_BLDG_PINECONE_LIBRARY_V01": {
    "assetId": "PIKU_BLDG_PINECONE_LIBRARY_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_BLDG_PINECONE_LIBRARY_V01.glb",
    "contentHash": "077f548d1322",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_BLDG_DEEPGRAM_RADIO_V01": {
    "assetId": "PIKU_BLDG_DEEPGRAM_RADIO_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_BLDG_DEEPGRAM_RADIO_V01.glb",
    "contentHash": "d8dd4a5f2b70",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_BLDG_FLYIO_SKYPORT_V01": {
    "assetId": "PIKU_BLDG_FLYIO_SKYPORT_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_BLDG_FLYIO_SKYPORT_V01.glb",
    "contentHash": "68e54f466028",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_BLDG_WORKOS_GATEHOUSE_V01": {
    "assetId": "PIKU_BLDG_WORKOS_GATEHOUSE_V01",
    "version": "1.0.0",
    "type": "environment",
    "url": "/models/PIKU_BLDG_WORKOS_GATEHOUSE_V01.glb",
    "contentHash": "f9c5e14d2b7b",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_LOGO_BOX_V01": {
    "assetId": "PIKU_LOGO_BOX_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_LOGO_BOX_V01.glb",
    "contentHash": "6433409c234d",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_LOGO_PINECONE_V01": {
    "assetId": "PIKU_LOGO_PINECONE_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_LOGO_PINECONE_V01.glb",
    "contentHash": "4c276e971900",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_LOGO_DEEPGRAM_V01": {
    "assetId": "PIKU_LOGO_DEEPGRAM_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_LOGO_DEEPGRAM_V01.glb",
    "contentHash": "cd001e8455de",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_LOGO_FLYIO_V01": {
    "assetId": "PIKU_LOGO_FLYIO_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_LOGO_FLYIO_V01.glb",
    "contentHash": "41688364eff2",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_LOGO_WORKOS_V01": {
    "assetId": "PIKU_LOGO_WORKOS_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_LOGO_WORKOS_V01.glb",
    "contentHash": "5145ec84a668",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_KEEP_BOX_PARCEL_V01": {
    "assetId": "PIKU_KEEP_BOX_PARCEL_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_KEEP_BOX_PARCEL_V01.glb",
    "contentHash": "10324fe45816",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_KEEP_PINECONE_ACORN_V01": {
    "assetId": "PIKU_KEEP_PINECONE_ACORN_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_KEEP_PINECONE_ACORN_V01.glb",
    "contentHash": "7099822983e7",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_KEEP_DEEPGRAM_MIC_V01": {
    "assetId": "PIKU_KEEP_DEEPGRAM_MIC_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_KEEP_DEEPGRAM_MIC_V01.glb",
    "contentHash": "fc8c1cb245c3",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_KEEP_FLYIO_BALLOON_V01": {
    "assetId": "PIKU_KEEP_FLYIO_BALLOON_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_KEEP_FLYIO_BALLOON_V01.glb",
    "contentHash": "9ba3fd68e9fe",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  },
  "PIKU_KEEP_WORKOS_COMPASS_V01": {
    "assetId": "PIKU_KEEP_WORKOS_COMPASS_V01",
    "version": "1.0.0",
    "type": "prop",
    "url": "/models/PIKU_KEEP_WORKOS_COMPASS_V01.glb",
    "contentHash": "47ff577cdbaf",
    "format": "glb",
    "placeholder": false,
    "compatibleRigs": [],
    "attachmentPoints": [],
    "supportedAnimations": [],
    "placeholderGeometry": {
      "shape": "prop_sphere",
      "color": "#6f7bf7",
      "scale": [0.5, 0.5, 0.5]
    },
    "publicationStatus": "published"
  }
};

export const PUBLISHED_ASSET_COUNT = Object.keys(ASSET_MANIFEST).length;
