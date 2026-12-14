# Fish sprite pipeline
Turns the artist's species sheets (the original WhatsApp images) into `art/fish_sprites_*.webp` + `art/fish_sprites.json`.

1. `names.py` lists every sheet and the fish names in reading order (one duplicate image was dropped).
2. `sr_cells.py` finds each fish's box on its sheet (using `cut()` in `extract.py`) and upscales that patch 2x with EDSR
   (OpenCV contrib `dnn_superres`, model `EDSR_x2.pb` from github.com/Saafke/EDSR_Tensorflow).
3. `extract2.py` cuts each upscaled fish off the paper, flips it to face right, unfolds coiled eels (`straighten.py`),
   and packs everything into 2048-wide pages plus the JSON and a review sheet.
4. Copy the pages and JSON into `art/`, then run `python3 tools/build_species.py` and `python3 tools/pack_art.py`.
