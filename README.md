# DP Maker — Wisdom Ernakulam District Conference 2027

A public, mobile-friendly profile picture (DP) creator for **WhatsApp, Facebook, and Instagram** using the official **Wisdom Islamic Organization – Ernakulam District Mujahid Adarsha Sammelanam (2027 January 10, Pallikkara)** frame.

## Features
- **Upload** any photo (tap, drag & drop, or camera/gallery on mobile)
- **Crop & adjust** with touch drag, two-finger pinch-to-zoom, scroll zoom, zoom slider, rotate (90°), flip horizontal, and reset
- **Circle Preview** toggle to preview how the DP looks cropped inside a circle
- **HD Download** (`1200×1200` PNG) & native **Share** button on supported mobile browsers
- **100% Private** — all image processing runs client-side on the user's device; nothing is uploaded to any server
- **Fast Loading** — optimized `assets/frame.webp` (~275 KB) with `assets/frame.png` fallback

## Project Structure
```text
.
├── index.html          # Main page & Open Graph meta tags
├── style.css           # Responsive navy/magenta/teal theme
├── app.js              # Canvas editor, crop/zoom gestures, export/share
├── assets/
│   ├── frame.webp      # Optimized transparent-center DP frame (primary)
│   └── frame.png       # PNG fallback & social share preview image
├── .nojekyll           # Serves static files directly on GitHub Pages
└── .gitignore
```

## Run Locally
You can open `index.html` with any local static server:
```bash
python -m http.server 8765
```
Then visit `http://localhost:8765`.

## Deploy Publicly (Free)

### Option 1: GitHub Pages
1. Create a new **public** repository on [GitHub](https://github.com/new) (e.g., `wisdom-dp-maker`).
2. Push this local repo:
   ```bash
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
   git push -u origin main
   ```
3. In your GitHub repository, go to **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, then click **Save**.
5. Your public link will be live at `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/`.

### Option 2: Netlify Drop (Fastest, no Git needed)
Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag the `DP_Maker` folder onto the page to get an instant public `https://...netlify.app` link.

### Option 3: Cloudflare Pages / Vercel
Connect your GitHub repository (framework preset: **None / Static HTML**, build command: empty, output directory: `.`).
