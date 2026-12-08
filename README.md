# HTML Image Extractor

A static GitHub Pages site that extracts image URLs from pasted HTML and downloads selected images as a ZIP.

## Important browser limitation

This is a client-side website. A source website may prevent another site from fetching its images using Cross-Origin Resource Sharing (CORS). When that happens, the extractor can still list the image URL and offer an **Open image** link, but it cannot put that image into the ZIP. This is a browser security restriction, not a bug in the extractor. No proxy server is included.

The ZIP library is loaded from jsDelivr, so an internet connection is needed for ZIP downloads.
