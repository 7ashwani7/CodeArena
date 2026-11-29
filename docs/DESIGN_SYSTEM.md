# CodeArena — Design System Specification

> **Phase 02 Deliverable**  
> **Status:** Active & Implemented Design System  
> **Design Philosophy:** Clean, premium developer-tool aesthetic inspired by LeetCode, Linear, and modern engineering SaaS dashboards without duplicating their exact interfaces.

---

## 1. Design Direction & Aesthetic Principles

CodeArena’s interface is engineered specifically for developers, competitive programmers, and technical interview candidates.

1. **Restrained & Purposeful**: High information density without visual clutter. Visual cues are reserved for code status, problem difficulty, and execution feedback.
2. **Typography-First Hierarchy**: Crisp typography with high-contrast legibility using standard system fonts and monospace fonts for algorithmic code and statistics.
3. **No Decorative Fluff**:
   - Zero emoji icons — all iconography uses the unified `lucide-react` library.
   - Zero oversized pill-shaped buttons — buttons use rectangular geometries with subtle rounded corners (`4px` / `6px`).
   - Zero heavy gradients or distracting animations — transitions are swift (`150ms` - `200ms`).
4. **Accessible Contrast Ratios**: Full compliance with WCAG AA/AAA standards across both dark and light modes.
5. **Theme Persistence**: Dark and light themes persist automatically across browser sessions via `localStorage` and `data-theme` synchronization on the root HTML document.

---

## 2. Color Palette & Theme Tokens

### 2.1 Dark Theme (Default)
Engineered for long, focused programming sessions with deep, low-eye-strain surfaces:

| Token Name | Hex Value | Role & Description |
| :--- | :--- | :--- |
| **Background** | `#0D0D0D` | Canvas background |
| **Surface** | `#161616` | Primary cards, panels, navigation bars, tables |
| **Secondary Surface** | `#1E1E1E` | Table headers, dropdowns, modal footers, input focus |
| **Border** | `#2A2A2A` | Subtle dividers and component borders |
| **Border Hover** | `#3D3D3D` | Interactive border hover state |
| **Primary Text** | `#F5F5F5` | Headings, active code, primary content |
| **Secondary Text** | `#A1A1AA` | Labels, metadata, secondary descriptions |
| **Muted Text** | `#71717A` | Placeholder text, timestamps, shortcuts |
| **Accent** | `#F0A500` | Vibrant gold brand accent, primary CTA, active indicators |
| **Accent Text** | `#FBBF24` | High-visibility accent text |

### 2.2 Light Theme
Clean, high-contrast workspace for daytime and bright ambient environments:

| Token Name | Hex Value | Role & Description |
| :--- | :--- | :--- |
| **Background** | `#FFFFFF` | Canvas background |
| **Surface** | `#F8FAFC` | Primary cards, panels, navigation bars, tables |
| **Secondary Surface** | `#F1F5F9` | Table headers, dropdowns, modal footers, input focus |
| **Border** | `#E2E8F0` | Subtle dividers and component borders |
| **Border Hover** | `#CBD5E1` | Interactive border hover state |
| **Primary Text** | `#111827` | Headings, active code, primary content |
| **Secondary Text** | `#64748B` | Labels, metadata, secondary descriptions |
| **Muted Text** | `#94A3B8` | Placeholder text, timestamps, shortcuts |
| **Accent** | `#D99000` | Deep gold/amber brand accent, primary CTA |
| **Accent Text** | `#B47700` | High-visibility accent text |

### 2.3 Semantic Feedback & Difficulty Tokens

| Semantic Role | Dark Token | Light Token | Purpose |
| :--- | :--- | :--- | :--- |
| **Easy / Success** | `#10B981` | `#059669` | Easy problems, Accepted verdicts, Success toasts |
| **Medium / Warning**| `#F59E0B` | `#D97706` | Medium problems, Rate warnings, Attempted status |
| **Hard / Danger** | `#EF4444` | `#DC2626` | Hard problems, Wrong Answer/Runtime Errors, Destructive actions |
| **Info / Active** | `#3B82F6` | `#2563EB` | Status badges, informational dialogs, system metrics |

---

## 3. Spacing, Typography & Geometry

### Spacing Scale
- `var(--space-1)`: `4px`
- `var(--space-2)`: `8px`
- `var(--space-3)`: `12px`
- `var(--space-4)`: `16px`
- `var(--space-5)`: `20px`
- `var(--space-6)`: `24px`
- `var(--space-8)`: `32px`
- `var(--space-10)`: `40px`

### Border Radii
- `var(--radius-xs)`: `2px` (badges, tags)
- `var(--radius-sm)`: `4px` (buttons, inputs, select, pagination buttons)
- `var(--radius-md)`: `6px` (cards, tables, modals)
- `var(--radius-lg)`: `8px` (large containers)

---

## 4. Component Catalog

All components are cleanly exported from `client/src/components/common/index.js`.

### 1. Button
- **Variants**: `primary`, `secondary`, `outline`, `danger`, `ghost`
- **Sizes**: `sm` (28px), `md` (36px), `lg` (42px)
- **Features**: Built-in loading spinner, leading/trailing icons, disabled states.

```jsx
<Button variant="primary" size="md" icon={<Play size={14} />}>
  Run Code
</Button>
```

### 2. Input
- **Features**: Label, helper text, error validation state, clearable button (`X`), leading icon.

```jsx
<Input
  label="Problem Title"
  placeholder="e.g. Reverse Linked List"
  icon={<Search size={14} />}
  clearable
  onClear={() => setTitle('')}
/>
```

### 3. Select
- **Features**: Styled dropdown select with custom Lucide `ChevronDown`, support for label and option objects.

```jsx
<Select
  label="Language"
  value={lang}
  onChange={(e) => setLang(e.target.value)}
  options={[
    { value: 'javascript', label: 'JavaScript' },
    { value: 'python', label: 'Python 3' }
  ]}
/>
```

### 4. Modal
- **Features**: Accessible dialog, backdrop blur, Escape key dismissal, scroll lock, customizable footer.

```jsx
<Modal isOpen={isOpen} onClose={close} title="Create Custom Testcase">
  <p>Input arguments:</p>
</Modal>
```

### 5. Dropdown
- **Features**: Popover menu with trigger, alignment (`left` | `right`), `DropdownItem`, `DropdownDivider`, `DropdownHeader`, shortcut indicators, danger items.

```jsx
<Dropdown trigger={<Button variant="ghost">Actions</Button>}>
  <DropdownHeader>Options</DropdownHeader>
  <DropdownItem icon={<Code2 size={14} />} shortcut="⌘K">Format Code</DropdownItem>
  <DropdownDivider />
  <DropdownItem danger icon={<Trash2 size={14} />}>Reset Code</DropdownItem>
</Dropdown>
```

### 6. Tooltip
- **Features**: Accessible tooltip hovering above, below, left, or right of children with configurable delay.

```jsx
<Tooltip content="Submit solution for judging (Ctrl + Enter)" position="top">
  <Button variant="primary">Submit</Button>
</Tooltip>
```

### 7. Badge & StatusBadge
- **Badge**: Difficulty badges (`easy`, `medium`, `hard`), status badges (`solved`, `attempted`, `todo`), semantic badges (`accent`, `success`, `warning`, `error`, `info`, `tag`).
- **StatusBadge**: Pulsing live health indicator (`healthy`, `degraded`, `error`, `loading`).

```jsx
<Badge variant="medium">Medium</Badge>
<StatusBadge status="healthy" label="Sandbox Ready" />
```

### 8. Card
- **Compound Components**: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- **Props**: `hoverable`, `bordered`, `padding` (`sm`, `md`, `lg`).

```jsx
<Card hoverable bordered>
  <CardHeader>
    <CardTitle>Acceptance Rate</CardTitle>
    <CardDescription>Ratio of accepted submissions</CardDescription>
  </CardHeader>
  <CardContent>
    <h2>64.8%</h2>
  </CardContent>
</Card>
```

### 9. Table
- **Compound Components**: `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`.
- **Features**: Sortable headers with sort indicators, row hover highlights, responsive horizontal scrolling container.

```jsx
<Table>
  <TableHeader>
    <TableRow>
      <TableHead sortable sorted="asc">Title</TableHead>
      <TableHead>Difficulty</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow hover>
      <TableCell>Two Sum</TableCell>
      <TableCell><Badge variant="easy">Easy</Badge></TableCell>
    </TableRow>
  </TableBody>
</Table>
```

### 10. Tabs
- **Variants**: `underline` (LeetCode/Linear style) and `boxed` (segmented controls).
- **Features**: Active badge counts, leading icons, keyboard navigation (Arrow keys, Home, End).

```jsx
<Tabs
  tabs={[
    { id: 'desc', label: 'Description' },
    { id: 'sol', label: 'Submissions', badge: 5 }
  ]}
  activeTab={tab}
  onChange={setTab}
>
  <TabPanel active={tab === 'desc'}>Problem description...</TabPanel>
</Tabs>
```

### 11. Pagination
- **Features**: Page number buttons with ellipsis compaction, Previous / Next buttons, First / Last shortcuts, accessible ARIA attributes.

```jsx
<Pagination currentPage={page} totalPages={10} onPageChange={setPage} showFirstLast />
```

### 12. Sidebar
- **Features**: Collapsible developer tool sidebar with toggle button, `SidebarHeader`, `SidebarNav`, `SidebarItem`, `SidebarFooter`.

```jsx
<Sidebar>
  <SidebarHeader>CodeArena</SidebarHeader>
  <SidebarNav title="Navigation">
    <SidebarItem to="/problems" icon={<Code2 size={16} />} label="Problems" />
    <SidebarItem to="/dashboard" icon={<LayoutDashboard size={16} />} label="Dashboard" badge="New" />
  </SidebarNav>
</Sidebar>
```

### 13. Navbar
- **Features**: Brand logo with gold accent, navigation links, quick-search trigger (`/`), dark/light theme switch button, authenticated user menu, responsive mobile menu drawer.

### 14. Toast Notifications
- **Hook**: `useToast()` providing `toast.success()`, `toast.error()`, `toast.warning()`, and `toast.info()`.
- **Features**: Fixed position bottom-right, smooth slide-in animation, auto-dismissal, manual close button, accessible `role="alert"` / `aria-live`.

### 15. Loading Skeleton
- **Components**: `Skeleton` (width, height, circle) and `ProblemTableSkeleton` (full table shimmer placeholder).
- **Features**: High-performance CSS linear-gradient shimmer animation.

### 16. Empty State
- **Features**: Dashed border container, centered icon container, title, description, and action button.

### 17. Confirmation Dialog
- **Features**: Dedicated modal dialog for critical or destructive confirmations (`danger`, `warning`, `default`), loading state on confirm button.

```jsx
<ConfirmationDialog
  isOpen={isResetting}
  title="Reset Code"
  message="Are you sure you want to discard your changes and reload the starter code?"
  confirmText="Reset"
  variant="danger"
  onConfirm={handleReset}
  onCancel={() => setIsResetting(false)}
/>
```
