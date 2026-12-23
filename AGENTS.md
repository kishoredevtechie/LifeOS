# LifeOS

Apply both requirements to every LifeOS feature.

## Offline first

- Core tasks must work from the first launch after installation, including when the device has no connection. Keep the necessary data, models and processing on the device. Never gate local work on sign-in, a network check or a server response.
- Use the internet only for actions that genuinely require a remote resource. Explain the need at the point of use. If the connection fails, preserve local work, keep the rest of the app usable and let the user retry later.
- Test core flows offline, including reopening saved data after restarting the app. Test connection loss for any feature that uses the network.

## Zero cost

LifeOS must cost zero to run for users and maintainers.

- Avoid paid APIs, purchased tokens, subscriptions, paid infrastructure, trials and free tiers with billable overages.
- Check the cost of any new service before adding it. If a feature cannot run for free, explain the tradeoff and keep the existing free workflow working.
