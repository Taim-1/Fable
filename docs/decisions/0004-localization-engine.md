# Localization Engine

## Goal
Provide one locale-aware source of truth for user-facing text, plural rules, formatting and text direction.

## Languages
English is the first-launch default. Arabic uses RTL; English, French and Spanish use LTR. Language choice is persisted independently from theme choice.

## Runtime behavior
- Bundled locale JSON; no remote resources or web fonts.
- The common namespace is loaded at startup. Game namespaces are lazy-loaded.
- t(key, namespace, vars) resolves nested keys and interpolates variables.
- tp(key, count, namespace) uses Intl.PluralRules for the active language.
- Number and date formatting use Intl.NumberFormat and Intl.DateTimeFormat.
- Missing keys return the key itself and warn once in development. If a locale namespace fails to load, the engine falls back to its English resource without changing the selected language.
- Language changes update the store immediately; the app shell reflects matching lang and dir attributes.

## Arabic details
Arabic plural rules are driven by the runtime's six Intl.PluralRules categories. Arabic number formatting can use Arabic-Indic digits or Latin digits.

## Verification
Tests cover default language, RTL/LTR, all Arabic plural categories, French 0/1 singular behavior, English/Spanish one-vs-other, namespace laziness, missing-key behavior, locale fallback, event emission and Intl formatting.
