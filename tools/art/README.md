# Art pipeline

Turns AI-generated *originals* into palette-locked pixel sprites and packs them into Pixi atlases. No image generation happens here.

## Workflow
1. **Generate** originals (see prompt template) with a tool whose terms allow commercial/free-app use. Save as PNG in `art-src/<theme>/` (keep out of `public/`).
2. **Pixelate** to a theme palette:
   `npm run art:pixelate -- --in art-src/kitchen --out art-out/kitchen --theme kitchen --size 48 [--dither] [--sampling area|nearest]`
   Themes: `video-games`, `comics`, `thriller`, `kitchen` (32 colours each, `palettes/*.json`). Quantizing uses nearest colour in OKLab; `--dither` adds 4x4 ordered dithering. Alpha is thresholded (crisp edges).
3. **Review** the output by eye; regenerate or retouch weak ones.
4. **Pack**: `npm run art:pack -- --in art-out/kitchen --out public/assets/kitchen --name kitchen`
   Produces `kitchen.png` + `kitchen.json` (Pixi atlas; `Assets.load("/assets/kitchen/kitchen.json")`). Sprite name = file name. Set `scaleMode = "nearest"` on the texture in Pixi.
5. **Record** every asset in `public/assets/CREDITS.md` (tool, prompt, licence).

## Prompt template
> Single `<subject>`, centered, full body, side/3-4 view, flat simple shapes, bold clean outline, strong silhouette, limited colour palette of `<theme colours>`, plain white background, no text, no watermark, original design, not based on any existing character, brand or franchise.

Tips: generate at 512-1024 px square; one subject per image; avoid gradients and fine texture (they quantize badly); keep the subject filling ~80% of the frame. Remove the background before step 2 (alpha < 128 becomes transparent).

## Rules
- AI-generated originals only. No copyrighted likenesses (no Mario, no Dave the Diver characters/art/music...).
- Check the generator's licence before use; record it.
- Pixel size guide: characters 32-64 px, items/icons 16-32 px.
