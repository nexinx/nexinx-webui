# Nexinx web app

The browser app of the Nexinx ePaper platform. Store staff manage products, labels, templates, racks, areas, base stations and users with it.

It talks only to `nexinx-api`. In production, the nginx in this image serves the app and forwards `/api` to the API on the same address.

Built with React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui and TanStack Query.

## Develop

The easiest way is the full dev stack from `nexinx-devops`, with hot reload:

```bash
cd ../nexinx-devops
docker compose -f docker-compose.dev.yml up
```

Open http://localhost:5173 and sign in with `admin@example.com` / `Passw0rd1` (the super admin).

To run only the app on your machine against a running API:

```bash
npm install
VITE_PROXY_TARGET=http://localhost:8000 npm run dev
```

Checks: `npx tsc -b`, `npm run lint`, `npm run build`.

## How a label's template is chosen

A **template** is the layout a label shows: product name, price, barcode and so on. It is made for one display size, e.g. 2.9". Every label has a size, and it can only show a template of the same size.

### The order

Each time a label is rendered, the server takes the first of these that applies:

| # | Source | Where you set it |
|---|---|---|
| 1 | **The label's own template** | The **Template** dropdown when assigning (Product → Labels, Scan page, Labels → Assign product), or per label in Product → Labels → Assign / unassign |
| 2 | **The rack's default template**, if the label is on that rack and the sizes match | Racks → Edit → *Default template* |
| 3 | **The default template for the size** (★ Default) | Templates → ⋯ → *Set as default for 2.9"* |
| 4 | **The newest active template of the size**, only when the size has no ★ default | (automatic) |

If none applies, there is no active template of that size. The label can't be rendered, and the update fails with *"No active template for 2.9" displays. Create one first."*

### "Automatic"

Choosing **Automatic** in a Template dropdown means "don't pick one, use the order above". The dropdown shows what that currently means for the size, e.g. **Automatic (Milk)**.

When you assign a product with **Automatic**:
- **If the label already has a template**, it keeps it. Re-assigning never silently changes a design you picked.
- **If it has none**, it gets the template from steps 2–4, and that template is **stored on the label**. Later changes to the rack or size default then don't re-skin labels already in the store.

To make a label follow the defaults again, set its template back to **Automatic** in Product → Labels → Assign / unassign.

### Default template per size (★)

- **Only one ★ default per size.** Setting a new default replaces the old one, and the database enforces this.
- **Editing a template never changes the default.** Only *Set as default* or *Remove default* does.
- **A default must be active.** Deactivating it, or changing its size, removes the ★. An inactive template can't be made the default.
- **Changing the default** affects new assignments and labels set to Automatic; those are re-sent straight away. Labels with their own template keep it.
- **Without a ★ default**, step 4 applies: the newest active template of the size. "Newest" means most recently saved. Mark a default to make it predictable.

### Examples

You have two 2.9" templates, **Milk** (★ default) and **Standard price tag**:

| Situation | The label shows |
|---|---|
| New label, assigned with Automatic, not on a rack | Milk |
| New label, assigned with *Standard price tag* chosen | Standard price tag |
| Label on rack "Dairy 1" whose default template is Standard price tag, assigned with Automatic | Standard price tag |
| You make Standard price tag the ★ default | New assignments use Standard price tag; labels already showing Milk keep it |
| You set an existing label's template to Automatic | the current ★ default |
| A 4.2" label gets the 2.9" Milk template | refused: *Template "Milk" is for 2.9" displays, but this label is 4.2"* |

### Where this lives in the code

- Server rules: `nexinx-api/app/services/esl.py` (`resolve_template`, `default_template`, `bind`)
- Default endpoints: `POST` / `DELETE /api/v1/templates/{id}/default`
- Web UI: `src/components/common/template-select.tsx` (the dropdown), `src/pages/templates/templates-page.tsx` (★ badge and actions)

## Code layout

```
src/
  main.tsx, App.tsx      providers and routes
  pages/<module>/        one folder per page: products, labels, templates, racks, areas, stations, users, scan, …
  components/common/     shared pieces: badges, barcode, dialogs, template select, …
  components/ui/         shadcn/ui primitives
  features/resources.ts  API hooks (TanStack Query) for every resource
  lib/                   API client, types, formatting, permissions
  i18n/                  English (built in) and German (de.ts)
deploy/                  nginx config of the production image
```
