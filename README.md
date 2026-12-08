# HTML Image Extractor

A static GitHub Pages site that extracts image URLs from pasted HTML and downloads selected images as a ZIP.

## Deploy to GitHub Pages

1. Create a new GitHub repository (or use an existing one).
2. Upload `index.html`, `style.css`, and `script.js` to the repository's **root**.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select the `main` branch and `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site. The URL will appear in the Pages settings.

## What it detects

- `<img src>` and common lazy-load attributes (`data-src`, `data-original`, etc.)
- `srcset` and `<picture><source>` candidates
- `url(...)` references in inline CSS and `<style>` blocks
- Duplicate image URLs are removed.

The optional Page URL field is used to resolve relative paths such as `/images/photo.jpg`.

## Important browser limitation

This is a client-side website. A source website may prevent another site from fetching its images using Cross-Origin Resource Sharing (CORS). When that happens, the extractor can still list the image URL and offer an **Open image** link, but it cannot put that image into the ZIP. This is a browser security restriction, not a bug in the extractor. No proxy server is included.

The ZIP library is loaded from jsDelivr, so an internet connection is needed for ZIP downloads.
