# Mark Robot wardrobe production workshop

The hall, all eight workstations, fixtures, workflow tooling, vest and workwear details, five task poses and the five-second work cycle are original assets built in Blender for the Mark Robot factory viewer. Positions use metres. The machines illustrate equipment classes in a sample workshop. Individual catalogue options in the application link to their manufacturers. The neutral workshop geometry does not constitute machine installation or hazard-clearance drawings.

The facial geometry and texture references for the team are adapted from two CC0 figures built by Innerscene using MakeHuman public-domain assets. The factory uses simplified heads, hands, eyes and brows, with hair on the male workers. The Daniel trousers and footwear are retinted and tailored for use with the original cargo pockets, quilted jackets, cuffs and sleeves. Vest fabric is reprojected from the supplied uniform photograph into a small local atlas. Original arms and task animation are authored for this scene. All crew maps are packed inside the GLB.

- [Daniel, standing casual](https://www.innerscene.com/tools/library/3d-parts/daniel-3d-person-standing-casual-f788af5a) uses the project's existing [locally packaged source](../cad-people/SOURCES.md).
- [Amara, standing office](https://www.innerscene.com/tools/library/3d-parts/amara-3d-person-standing-office-2a16c294) is a CC0 reference with SHA-256 `1ab2cc1ef30faa3018ac4dd7389e49bd491757299ccc4002911ae871db71cc51`. The build downloads or accepts a cached copy via `MARK_FACTORY_AMARA_GLB` and verifies the checksum.
- [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) covers the referenced source people.
- The white chest, back and sleeve wordmarks are derived from the project's [WOW FURNITURE logo](../wow-furniture-logo.png). The jackets, navy sleeves, charcoal cargo trousers, boots and reflective details follow the uniform reference supplied by the owner. Brand artwork remains the owner's, independently of the CC0 anatomy.

Rebuild the model and poster using Blender 5.3 and `scripts/build-wardrobe-factory.py`, which loads `scripts/build-factory-workers.py`. Set `MARK_FACTORY_TEAM_DETAIL` to an output JPEG path to additionally render a three-view picture of the team at their workstations.
