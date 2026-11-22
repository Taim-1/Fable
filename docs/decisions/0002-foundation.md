# ADR 0002: Application foundation

- Status: accepted.
- React 18.3, TypeScript 5 strict, and Vite 5 form the client foundation.
- Zustand 4 is reserved for reactive state; game rules and core engines remain framework-agnostic.
- Storage is a typed localStorage adapter with an in-memory fallback. It is local-only and makes no network requests.
- Capacitor 6 is the native packaging layer; platform projects are added during release packaging.
- The detailed `NightVerse.md` product specification was referenced by the supplied master brief but was not provided. The master brief is the current implementation source until the authoritative specification is supplied.
