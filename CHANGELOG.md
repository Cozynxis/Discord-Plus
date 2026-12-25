# Changelog

All notable changes to Discord+ are documented here.

## [Unreleased]

- Automatically recognize standard and seasonal Discord notification, ringtone, join, leave and disconnect audio hashes; restrict replacement to Discord static sound assets and improve audio unlocking.

- Added opt-in detection and local mapping of hashed native HTML audio assets for sound replacement; Web Audio-only native playback remains unsupported.

- Explicit M4A/AAC upload support and MIME normalization; recognized enabled native sounds now suppress original playback even on custom playback failure, avoid repeated call overlap and stop on source reset or configuration changes.

- Fixed native sound script regex syntax; incoming/outgoing call uploads now allow 120 seconds and 6 MB, with cancellation on native pause/load and a two-minute playback safety limit. Added unlimitedStorage for local audio files.

- Simplified the Sounds page with native-style grouped rows, compact controls and no decorative music banner.

- Switched custom audio playback to decoded Web Audio buffers to avoid media URL restrictions; added live volume percentages, playback indicators and detailed errors.

- Improved Sounds settings with animated cards, individual toggles, stop/preview controls and experimental replacement of recognized native HTML audio sounds. Hashed asset names and Web Audio playback are not yet supported.

- Added Sounds settings with local audio uploads, previews, volume controls, reset and optional interface click sounds. Native notification and call replacement is not yet implemented.

- Refreshed public README and homepage for Beta V2.0, simplified installation information and highlighted new personalization features.

## [Beta V2.0] — 2026-12-23

Internal extension version: 0.1.33.


### Project
- Updated the in-extension release notes with all new personalization features, improvements and fixes for the upcoming publication.
- Replaced broad native sidebar collapse selectors with individually verified nested settings branches to preserve navigation when switching from Appearance and other settings.
- Fixed missing settings navigation when opening release notes from the update notification by removing the overly broad sidebar collapse rule.
- Collapse native settings submenus across all sidebar categories while Discord+ settings are open.
- Polished NEW feature badges, added a badge to Custom Icons, and restored green active status color feedback.
- Improved settings contrast and native theme compatibility across Light, Ash, Dark and Onyx, including popovers and dialogs.
- Replaced inline status color wheels with compact animated popovers using the existing Discord+ color picker styling.
- Added custom presence colors with four status previews, individual color wheels, brightness, HEX input, Apply and Reset.
- Fixed build validation for content scripts without CSS files.
- Resolve server names from matching rendered guild data instead of tooltip descriptions; refresh the picker when names arrive.
- Hide original icon artwork while customized, add drag and wheel crop controls, and improve server name lookup.
- Improved native Home icon preview, alternate Home artwork detection and server name discovery.
- Added searchable server icon picker with server thumbnails and improved icon target detection.
- Added local custom Home and per-server icons with image upload, crop preview, scale, positioning and reset.
- Expanded Custom Font to 50 device font choices plus Default, with searchable categories and live typeface samples.
- Removed the homepage wallpaper showcase for a cleaner layout.
- Improved the homepage wallpaper preview with continuous image framing and translucent interface panels.
- Refined homepage visuals with supplied neon wallpaper, consistent outline icons and simplified feature sections.
- Refreshed homepage hero, feature showcase and upcoming background release preview.
- Updated website feature previews for the upcoming release and refined the optional uninstall feedback page.
- Connected optional uninstall feedback to Supabase and added private admin statistics and response management.
- Added uninstall landing page with optional feedback draft, support links and automatic Chrome uninstall URL.
- Polished the update notification and unified its wording for installation testing and updates.
- Show the one-time Discord notification on first installation as well as genuine version updates.
- Highlighted community suggestions, added NEW feature label and one-time update notification with changelog navigation.
- Refined wallpaper member list, message headers, reactions and composer transparency.
- Matched wallpaper panel transparency to preview and added green active background indicator.
- Unified wallpaper across Discord workspace with translucent sidebar layers matching the preview.
- Restore saved custom backgrounds after navigation, reload and Discord root style changes.
- Improved wallpaper CSS precedence, animated preview transitions and immediate settings sidebar injection (unreleased).
- Added local custom chat backgrounds with confirmation preview and a community website link in Overview (unreleased).
- Configured the official Chrome Web Store extension ID in the manual publishing workflow.
- Linked the official Chrome Web Store listing from the website and README.
- Separated customer and admin ticket chat modes, including sender identity and ticket navigation.
- Fixed guest chat initialization when optional admin controls are missing and refreshed the chat script cache.
- Fixed staff message alignment using server-assigned sender roles and repaired chat presence permissions.
- Added custom message actions, inline editing and confirmed deletion for support messages.
- Added support chat read receipts, animated typing indicators and explicit staff/requester alignment.
- Added admin ticket priorities, priority filtering and priority sorting.
- Added separate support staff profiles, consistent chat alignment and improved ticket status controls.
- Added compact inline image previews and a full-size image viewer to support chats.
- Replaced ticket conversation dialogs with a dedicated responsive chat page and message composer.
- Added custom dropdown controls and best-effort context menu and developer shortcut restrictions.
- Added device selection to support tickets and restricted new tickets to Chrome.
- Refined the support ticket creation button and spacing above ticket filters.
- Fixed support page spacing, responsive ticket layout, empty states and dialog form alignment.
- Added private support ticket workspace, chat, attachments and administrator status controls.
- Redesigned privacy information and added a dedicated MIT License page with legal navigation and responsive layouts.
- Added animated homepage FAQ dropdowns and a custom GitHub Pages 404 page with recovery navigation.
- Refined compact idea cards and added clickable post detail dialogs with full descriptions, attachments and discussion.
- Simplified the homepage theme preview into a compact interactive color picker and removed the text-size slider.
- Added retractable community upvotes, shared roadmap counts, popularity sorting and compact idea cards with comment counts.
- Expanded homepage with interactive theme, accent and text-size previews, feature cards, FAQ and entrance animations.
- Redesigned admin workspace with overview, sidebar, editing dialogs, image moderation and renameable default status.
- Fixed repeated profile editing, moved idea creation into a modal, added up to three compressed image attachments, and polished the roadmap.
- Fixed navigation from the admin panel and all community pages to use canonical directory URLs instead of legacy HTML pages.
- Added custom uploaded community avatars and clean directory URLs with nested admin redirects.
- Added optional local community nicknames and avatar icons, public comment attribution, and a redesigned comment composer.
- Removed public admin navigation links, added the /admin/ route, and polished the sticky admin navigation and sign-in screen.
- Refined community navigation, idea cards, anonymous comment layout, roadmap columns and admin dashboard styling.
- Replaced the long homepage with a compact landing page and unified Home, Idea Board, Roadmap and Support navigation.
- Added separate Roadmap, Support, Community Privacy and Admin pages with shared Supabase integration and moderation controls.
- Added the community Idea Board and linked it from the homepage navigation, hero and support section.
- Separated website deployments from extension builds and updated Chrome publishing to API v2.
- Added a public privacy policy, MIT license and contribution guidelines.
- Refreshed the README with browser installation badges and feature information.
- Added this changelog.
- Added the project website with automatic changelog updates.
- Expanded the website with interactive theme previews, setup instructions, FAQ and release filters.
- Reformatted website source files for readability.

## [BetaV1.0] — 2026-12-18

First public beta, submitted to the Chrome Web Store for review.
Internal extension version: 0.1.32.

### ✨ Added
- Discord+ settings integrated into Discord Web.
- Built-in theme presets and a custom Theme Creator.
- Solid and gradient themes with adjustable colors, brightness and gradient direction.
- Custom accent colors and fonts.
- Automatic saving of personalization preferences.
- Welcome screen and Overview page with release notes.

### 🎨 Improved
- Discord-style personalization controls and custom color picker.
- Theme surface colors, gradient rendering and interface contrast.
- Accent color integration across supported interface elements.

### 🛠️ Fixed
- Theme persistence and restoration across page transitions.
- Color picker and font menu dismissal behavior.
- Gradient and settings panel rendering issues.

---

Future releases will list new features, improvements, fixes and removals under their respective versions. Repository-only changes may be recorded under Unreleased without changing the extension version.
