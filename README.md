# LifeOS

LifeOS is a React Native app for tracking purchases and warranties on Android and iOS. The current build runs the TypeScript starter screen.

## First milestone — invoice import

- [ ] Select a JPEG or PDF and preview the invoice.
- [ ] Extract the seller, invoice number, purchase date and currency, plus each product's name, quantity and price.
- [ ] Let the user review and correct individual products before saving them under one invoice.
- [ ] Record warranty terms for each product. Leave missing coverage information as **Unknown** and ask the user to confirm ambiguous dates.

## Local setup

Use Node.js 22.11 or newer and npm. Follow the [React Native environment setup guide](https://reactnative.dev/docs/set-up-your-environment) for Android Studio or Xcode.

```sh
git clone https://github.com/kishoredevtechie/LifeOS.git
cd LifeOS
npm ci
npm start
```

Keep Metro running. In a second terminal, run the command for your platform from the project root.

| Platform | Command | Target |
| --- | --- | --- |
| Android | `npm run android` | Running emulator or connected device |
| iOS | `npm run ios` | iOS Simulator on macOS |

The iOS project uses Swift Package Manager. To refresh native dependencies manually, run `npx react-native spm update`.

## Feature development

Start a `feature/<name>` branch from the latest `main`. Run `npm run check` before opening a pull request into `main`. This checks TypeScript, runs ESLint and executes the Jest tests. For changes affecting the app, test the relevant screens on a simulator or device too.

Keep private test invoices in the ignored `local-invoices/` directory. Use synthetic invoices in committed tests. Keep service credentials on the backend. The Android template uses a shared debug key, so configure release signing before distributing a build.
