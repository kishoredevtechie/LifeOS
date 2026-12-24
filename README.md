# LifeOS

LifeOS is a React Native app for tracking purchases and warranties on Android and iOS.

## Offline first

After installation, everyday tasks must work without internet access, including on first launch. You can attach a local bill, enter details, save purchases, reopen them after restarting the app, search and check warranty dates offline.

Use the internet only when an action needs a remote resource. For example, a file stored only in iCloud or Google Drive may need to be downloaded first. If the connection drops, the app should explain which step needs internet, preserve your local work and let you retry later. Other features must remain available.

## Zero-cost requirement

Every LifeOS feature must work without paid APIs, token purchases, subscriptions, paid hosting or services that start billing after a free quota. This applies to the developer and the person using the app. Prefer on-device processing and local storage for new features.

There are no accounts, usage quotas or paid APIs. All invoice handling runs on the device.

## Purchase and Warranty Manager

<img src="docs/invoice-import.png" width="280" alt="Attach an invoice"> <img src="docs/invoice-review.png" width="280" alt="Enter purchase details">

1. Tap **Upload invoice** to select an unlocked PDF or JPEG, choose a photo or use the camera. The limit is 15 MB and 10 pages.
2. Enter a product name. Add the purchase date in `YYYY-MM-DD` format if known. Select **Unknown**, **Yes** or **None** for warranty coverage.
3. For covered items, enter months or a printed expiry date. A printed date takes precedence over the estimate. Use **Add product** for another item on the same bill.
4. Tap **Save purchase**. Search by product name, open the purchase and tap **View invoice** to zoom or change pages offline.

LifeOS keeps a private copy of the original file, page previews and the details you enter. It skips text recognition entirely. Existing purchases still open. Saving an edit replaces legacy fields such as seller and price with the simplified record. Deleting a purchase or uninstalling LifeOS removes the corresponding local copies. Keep separate originals.

### Code organization

`App.tsx` sets up the application. Under `src/invoices/`, `PurchaseManager.tsx` switches screens, `usePurchases.ts` manages state and file operations, and `model.ts` handles validation and warranty dates. The home and purchase screens live in `screens/`. The reusable invoice viewer lives in `components/`. The native attachment bridge is exposed through `files.ts`.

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
