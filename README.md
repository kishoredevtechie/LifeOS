# LifeOS

LifeOS is a React Native app for tracking purchases and warranties on Android and iOS.

## Offline first

After installation, everyday tasks must work without internet access, including on first launch. You can scan a local invoice, correct details, save purchases, reopen them after restarting the app, search and check warranty dates offline.

Use the internet only when an action needs a remote resource. For example, a file stored only in iCloud or Google Drive may need to be downloaded first. If the connection drops, the app should explain which step needs internet, preserve your local work and let you retry later. Other features must remain available.

## Zero-cost requirement

Every LifeOS feature must work without paid APIs, token purchases, subscriptions, paid hosting or services that start billing after a free quota. This applies to the developer and the person using the app. Prefer on-device processing and local storage for new features.

**Scanning costs ₹0 per invoice.** LifeOS has no scan credits or monthly scanning quota. JPEG and PDF recognition, review, saving, search and warranty calculations work with files already on the device. If a scan misses a field, enter it manually. No paid fallback runs.

## Purchase and Warranty Manager

<img src="docs/invoice-import.png" width="280" alt="Invoice import options on the LifeOS home screen"> <img src="docs/invoice-review.png" width="280" alt="Review of a synthetic two-product invoice">

1. Select **Upload invoice** to choose a JPEG or an unlocked PDF. You can also take a photo or pick one from Photos. The import limit is 15 MB and 10 pages.
2. Tap the file thumbnail to preview, zoom or change pages. Check the seller, purchase date, currency, invoice number, product names, quantities and line totals. Enter unclear dates in `YYYY-MM-DD` format.
3. Add or remove products as needed. Choose **Unknown** if the invoice says nothing about coverage. For a warranty, enter the duration in months or a printed expiry. A printed date takes precedence over the estimate based on the purchase date.
4. Tap **Save purchase**. Search by product, seller or invoice number, then open any record to review, edit or delete it.

On first launch, **Try a sample invoice** runs a synthetic PDF through the same reader. It contains headphones with a 12-month warranty and two cables with no stated coverage.

### Recognition and storage

LifeOS reads embedded text and its position on digital PDF pages with PDFKit on iOS and [PdfBox-Android](https://github.com/TomRoush/PdfBox-Android) on Android. For photos and pages without usable text, the app runs [Apple Vision](https://developer.apple.com/documentation/vision/recognizing-text-in-images) or the [bundled Google ML Kit model](https://developers.google.com/ml-kit/vision/text-recognition/v2/android) on the device.

The parser looks for common English invoice labels. For Amazon India tax invoices with HSN product rows, it opens the preview on the goods page, reads day-first invoice dates and uses the tax-inclusive product line total. Separate marketplace fees and shipping charges are excluded. A warranty stays unknown unless the invoice states coverage. LifeOS does not verify coverage with manufacturers. Check the fields before saving, especially for blurry scans or unfamiliar layouts.

No API key or account is required. LifeOS saves the local invoice copy, previews and confirmed fields in the app's private storage. Discarding a draft removes its copy. Interrupted drafts are cleared on the next launch. There is no cloud sync. Keep separate copies of important invoices because uninstalling the app removes its data.

## Local setup

Use Node.js 22.11 or newer and npm. Follow the [React Native environment setup guide](https://reactnative.dev/docs/set-up-your-environment) for Android Studio or Xcode.

```sh
git clone --branch feature/invoice-import https://github.com/kishoredevtechie/LifeOS.git
cd LifeOS
npm ci
npm start
```

Keep Metro running. In a second terminal, run the command for your platform from the project root.

| Platform | Command | Target |
| --- | --- | --- |
| Android | `npm run android` | Running emulator or connected device |
| iOS | `npm run ios` | iOS Simulator on macOS |

The iOS project uses Swift Package Manager. Run `npx react-native spm update` in the project root to generate local iOS packages before first opening a fresh checkout in Xcode. Rebuild the native app after pulling changes to the invoice modules.

## Feature development

Start a `feature/<name>` branch from the latest `main`. Run `npm run check` before opening a pull request into `main`. This checks TypeScript, runs ESLint and executes the Jest tests. For changes affecting the app, test the relevant screens on a simulator or device too.

Keep private test invoices in the ignored `local-invoices/` directory. Use synthetic invoices in committed tests. The Android template uses a shared debug key, so configure release signing before distributing a build.
