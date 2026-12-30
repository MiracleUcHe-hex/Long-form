# Toon test shot (vertical, 1080x1920, 24 fps)

An inked, hard-shadowed 3D cartoon look made entirely in code with Three.js inside Remotion.

- `src/toon.ts`: the look (two-tone paint shading, plum shadows, ink outlines, sky, lantern light, camera motion blur)
- `src/geo.ts`: geometry helpers and the organic-shape mesher
- `src/people.ts`: characters, faces and posing
- `src/body.ts`: jointed hands and grips, planted-foot walk, robe that follows the legs
- `src/face.ts`: expression system (mood presets that can be blended), drawn faces, jaw movement, tears
- `src/Faces.tsx`: expression test (`python3 scripts/faces_audio.py`, then `COMP=Faces node scripts/render.mjs 1.35 "" out/expressions.mp4`)
- `src/Thief.tsx`: "The Backwards Thief" preview, no captions (`python3 scripts/thief_audio.py <kokoro folder>`, then `COMP=Thief node scripts/render.mjs 1.35 "" out/backwards-thief-preview.mp4`)
- `src/Short.tsx`: "The Backwards Thief", the full 83-second Short, no captions. Sound: `python3 scripts/short_audio.py <kokoro folder>`. Render: `COMP=Short node scripts/render.mjs 1.35 "" out/backwards-thief.mp4` (give a frame range such as `0-330` as the second argument to render in parts). The verse is Matthew 6:3-4, World English Bible (public domain), with the middle clause left out; the story itself is invented to illustrate it.
- `src/Cast.tsx`: the character sheet, for checking faces and clothes. Frames 0-23 are portraits by day (4 angles each), 24-47 the same by lantern light, 48-65 full bodies (standing, walking, side). `COMP=Cast sh scripts/sheet.sh 1,4,9,14,16,20 1 6` puts them in one picture, `out/qa/grid.png`.
- `src/Move.tsx`: walking and hands test (`COMP=Move node scripts/render.mjs 1.35 "" out/walk-and-hands.mp4`)
- `src/world.ts`: well, village, palms, props
- `src/Shot.tsx`: camera, acting, captions
- `scripts/audio.py`: narration (Kokoro), word timings (Whisper) and synthesised sound

```
npm install
npm run studio                          # live preview (needs a GPU to be smooth)
node scripts/stills.mjs 0,60,120        # quick check frames in out/qa
node scripts/render.mjs                 # out/toon-shot.mp4
```

Set `CHROME=/path/to/chrome` to choose a browser and `GL=angle` to render on a GPU.
Audio needs `pip install kokoro-onnx faster-whisper soundfile`, ffmpeg, and the folder holding the Kokoro v1.0 model files:
`python3 scripts/audio.py <model-folder>`.
