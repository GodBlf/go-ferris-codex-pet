# GoFerris

GoFerris is a custom pet for Codex desktop. The turquoise crab combines Ferris's shell and claws with the Go gopher's eyes and buck teeth. It has nine animations, including a quiet idle blink, a sideways scuttle, and a one-claw wave.

![GoFerris showing all nine animation states](go-ferris-preview.gif)

## Install

1. Download the [transparent spritesheet](https://raw.githubusercontent.com/GodBlf/go-ferris-codex-pet/main/go-ferris/spritesheet.webp).
2. In Codex desktop, open **Settings → Pets → Upload pet** and select the WebP file.
3. Enter **GoFerris** as the name and select it in **Pets**. The [Codex Pets guide](https://learn.chatgpt.com/codex/pets?surface=app#upload-a-custom-pet) covers the upload flow.

For a local package install, put both files from `go-ferris/` in `~/.codex/pets/go-ferris/`, then refresh the pet list.

## Rebuild the spritesheet

```sh
npm install --no-save --no-package-lock sharp
node build-pet.cjs
```

The builder writes the manifest and lossless 1536 × 1872 WebP spritesheet to `go-ferris/`. The atlas contains 57 frames across nine animation rows.

GoFerris is fan art inspired by the [Go gopher](https://go.dev/blog/gopher) and [Ferris](https://rustacean.net/).
