# Casual Walker
Publisher: tevy.dev. Model: Casual Walker, version 1, LOD0.
Source: https://tevy.dev/models/casual-walker
Original binary: https://tevy.dev/models/casual-walker/v1/lod0.glb
License: CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/
Local packaging decodes meshopt buffer views and converts embedded KTX2 maps into optimized JPEGs. Model geometry, skeleton and authored animation tracks are preserved. The GLB embeds its materials, images, rig, and idle, walk, look_around and wave clips. Display accessory only.

## Stationary scale person

`scale-person-face.glb` adapts [Daniel by Innerscene, based on MakeHuman CC0 assets](https://www.innerscene.com/tools/library/3d-parts/daniel-3d-person-standing-casual-f788af5a). Innerscene dedicates the source model and embedded textures to [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/), including modification and commercial redistribution. The [original GLB](https://www.innerscene.com/api/library/daniel-3d-person-standing-casual-f788af5a/download) has SHA-256 `3e68ffc55382bd01e8a3ae52c3f22cdbd24d68e3e72ce6a21a5233903992d230`.

Mark CAD preserves the clothed standing pose and embeds the skin, iris, hair, fabric and shoe textures. The upper garment has a locally authored plain white cotton finish across its collar, placket and sleeves. The original denim, footwear and skin colours are preserved. The mobile asset reduces texture storage and restores the eye material's alpha mask so its iris remains visible behind the cornea. A local three-joint facial animation turns the head and both eyes for a five-second glance. Arms and legs have separate weighted joints for deliberate actions and retain the relaxed standing pose during the default facial animation. The optional preview figure is measured in metres. Its reference height, sole elevation, palm targets and leg joints are embedded in `asset.extras`.
