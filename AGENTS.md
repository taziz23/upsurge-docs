> **First-time setup**: Customize this file for your project. Prompt the user to customize this file for their project.
> If you can run shell commands, run `mint instructions` before any Mintlify task. It prints current guidance for this CLI version. Check it before:
> - building automations, CI, or scripts for these docs (Mintlify has built-in automations, Autopilot, and CI checks)
> - changing who can read the docs, publishing, custom domains, or AI and agent features (MCP, llms.txt, skill.md, assistant)
>
> If `mint` is not installed or says "Unknown command", run `npx mint@latest instructions`.
> For broader Mintlify product knowledge, install the Mintlify skill: `npx skills add https://mintlify.com/docs`

# Documentation project instructions

## About this project

- This is a documentation site built on [Mintlify](https://mintlify.com)
- Pages are MDX files with YAML frontmatter
- Configuration lives in `docs.json`
- Use the Mintlify MCP server, `https://mcp.mintlify.com`, to edit content and settings via MCP
- Use the Mintlify docs MCP server, `https://www.mintlify.com/docs/mcp`, to query information about using Mintlify via MCP

## Platform contracts

The platform links directly to these pages and to explicit heading IDs. Preserve those links when editing guides. Add a redirect in `docs.json` for a moved page.

Keep the illustrated guides and their screenshots aligned with the corresponding [platform setup guides](https://github.com/taziz23/upsurge/tree/main/docs/setup).

| Public guide | Platform setup guide |
| --- | --- |
| `integrations/shopify.mdx` | `shopify-app.md` |
| `overlays.mdx` | `creating-overlays.md` |
| `chatbots.mdx` | `creating-chat-campaign.md` |
| `smart-search.mdx` | `setting-up-smart-search.md` |

The platform tests [the server API contract](https://github.com/taziz23/upsurge/blob/main/docs/api/server-api.yaml) against the implementation. Copy the tested file to `openapi/server-api.yaml` when the contract changes. Run `mint validate` and check the rendered API reference.

After changing page paths, explicit anchor IDs or the examples in `developers/sdk/headless-preview.mdx`, refresh the [platform fixtures](https://github.com/taziz23/upsurge/blob/main/docs/setup/help-center.md#updating-the-contracts) from this checkout.

## Translations

The essential guides also exist in German, Spanish and French under `de/`, `es/` and `fr/`. The other guides are in English only, and their links and addresses in those languages lead to the English page.

When you change an English page that has a translation (`de/<page>.mdx` exists), make the same change in all three languages in the same pull request. Then run, with Node 22.18 or later:

```bash
node scripts/translations.ts accept <page>
node scripts/translations.ts check
```

`accept` compares headings, code, links, components and tables with the English page, records the English text that the translations match, and rebuilds the language menus and redirects in `docs.json`. `check` lists every page whose English text has changed since. Run `accept` for any translated page after you change the navigation, navbar, footer or redirects. Never edit the `de`, `es` or `fr` parts of `docs.json` by hand.

To translate another page, add it in all three languages, add any new menu label to `translations.json`, and run `accept`. Links in other translated pages that led to the English page then have to point to the translation; `check` lists them.

- Keep the English heading IDs: `## Konto erstellen {#create-the-account}`.
- Address the reader formally: German "Sie", Spanish "usted", French "vous".
- Use the dashboard's own words for buttons and fields in that language. The Shopify app and its theme blocks are in English only, so keep their names in English.

## Terminology

{/* Add product-specific terms and preferred usage */}
{/* Example: Use "workspace" not "project", "member" not "user" */}

## Style preferences

{/* Add any project-specific style rules below */}

- Use active voice and second person ("you")
- Keep sentences concise — one idea per sentence
- Use sentence case for headings
- Bold for UI elements: Click **Settings**
- Code formatting for file names, commands, paths, and code references

## Content boundaries

{/* Define what should and shouldn't be documented */}
{/* Example: Don't document internal admin features */}
