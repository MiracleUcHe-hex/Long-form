# Apple setup

Each organization connects its own account. The platform has no Apple credentials of its own, and needs none.

## What the organization needs

- Membership of the Apple Developer Program as an organization.
- An app record in App Store Connect with the same bundle identifier as the build.
- An IPA exported from Xcode with the App Store Connect option, signed by its own team.

## Connecting

1. In App Store Connect, as Account Holder or Admin, open Users and Access > Integrations > App Store Connect API.
2. Create a team key with the App Manager role and download the `.p8` file. Apple allows one download.
3. In the hub, open Integrations and enter the issuer ID, key ID, `.p8` file and Team ID.

The key is tested with Apple before it is saved. With a Team ID set, builds signed by another team are refused.

## What is automatic and what is not

| Step | Who |
| --- | --- |
| Validate the build and read its metadata | Hub |
| Send the build to App Store Connect | Hub, when someone presses Deliver |
| Listing, export compliance, selecting the build, submitting for review | A person, in App Store Connect |
| Review and approval | Apple |
| Read back the status | Hub, every 30 minutes (`APPLE_SYNC_INTERVAL_MINUTES`) or on Sync now |
| Assign a Custom App to people or devices | The receiving organization, in Apple Business Manager |

A status counts only if Apple reports it for the same version and build number. A build delivered with Xcode or Transporter is picked up the same way.

## Custom Apps

Create a release with the Custom App method. In App Store Connect, under Pricing and Availability, choose private distribution and add the receiving organization's ID. Do this before the first approval: Apple does not let an app that has been approved for public distribution become private.

## Problems

| Message | Fix |
| --- | --- |
| Apple rejected the API key | The IDs do not match the file, or the key was revoked. Create a new key |
| No app with the bundle identifier exists | Create the app record in App Store Connect first |
| This build is not signed for App Store Connect | Export again with the App Store Connect option |
| Apple could not process the build | The message includes Apple's reasons. Upload a corrected build with a higher build number |
