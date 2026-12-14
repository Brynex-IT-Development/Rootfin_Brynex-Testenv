# RootFin User Manual

**System:** RootFin (Brynex Financial Software) – retail, rental, inventory, purchase and daybook management
**Manual version:** 3.0 · **Verified against:** the frontend and backend source as of 2026-11-19

> **Written for:** store staff, store managers, cluster managers, financial heads and administrators who are new to RootFin.

---

## How to use this manual

- Every menu name, page, button and message in this manual is taken from the running code, so the wording on screen should match.
- Each module has a **Status** note where needed:
  - **Live** – fully connected and saves data.
  - **Not connected yet** – the page looks usable but does not save to the server. Do not rely on it for real records.
  - **Partial** – some buttons work and some show "will be implemented" messages. Those are listed in Section 16.
- Pages are described by their **web address** (for example `/sales/invoices`). You can type the address in the browser's address bar, but menu access depends on your role (see Section 2).

## Contents

1. [Getting started: logging in and logging out](#1-getting-started-logging-in-and-logging-out)
2. [Roles and what each role can see](#2-roles-and-what-each-role-can-see)
3. [Finding your way around: sidebar, header and shortcuts](#3-finding-your-way-around-sidebar-header-and-shortcuts)
4. [The Daybook Guard (why a page is blocked)](#4-the-daybook-guard-why-a-page-is-blocked)
5. [Day Book: recording and closing the day](#5-day-book-recording-and-closing-the-day)
6. [Financial Summary and daybook reports](#6-financial-summary-and-daybook-reports)
7. [Income, expenses and cash/bank movements](#7-income-expenses-and-cashbank-movements)
8. [Sales: invoices, POS billing and returns](#8-sales-invoices-pos-billing-and-returns)
9. [Items, item groups and stock](#9-items-item-groups-and-stock)
10. [Inventory movements: adjustments, transfers, store orders and reorder alerts](#10-inventory-movements-adjustments-transfers-store-orders-and-reorder-alerts)
11. [Purchasing: vendors, orders, receives, bills and vendor credits](#11-purchasing-vendors-orders-receives-bills-and-vendor-credits)
12. [Reports](#12-reports)
13. [Administration: dashboard, closing approvals, stores and users](#13-administration-dashboard-closing-approvals-stores-and-users)
14. [Daily end-of-day checklist](#14-daily-end-of-day-checklist)
15. [Troubleshooting](#15-troubleshooting)
16. [Pages that are not finished](#16-pages-that-are-not-finished)
17. [Glossary](#17-glossary)

---

## 1. Getting started: logging in and logging out

### Logging in
1. Open RootFin in a modern browser (Chrome or Edge recommended) and go to `/login`.
2. Enter your **Email** and **Password**. (The fields are labelled "Enter your email address" and "Enter your password".)
3. Click the sign-in button. If the details are wrong you will see **"Login failed"**.
4. After login you land on:
   - **Dashboard** – for Admins, Super Admins and Financial Heads.
   - **Cluster managers** – the Financial Summary page.
   - **Everyone else** – the Day Book (`/daybook`).

> **There is no "Forgot password" link.** Ask an Administrator to reset your password (Section 13.5).

Your login is stored in the browser. Clicking **Logout** clears it. If you share a computer, always log out.

### Logging out
1. Hover over the left edge of the screen (or tap it on a touch screen) to open the sidebar.
2. Click your name/avatar at the bottom of the sidebar.
3. Click **Logout**.

---

## 2. Roles and what each role can see

RootFin uses two fields on each user account:

| Field | Values in the Add User form | Meaning |
| :--- | :--- | :--- |
| **Role** | Store User, Store Manager, Cluster Manager, Financial Head, Admin, Super Admin (stored as `store_user`, `store_manager`, `cluster_manager`, `financial_head`, `admin`, `superadmin`) | What kind of job the account does. |
| **User Type** (called `power`) | Normal, Admin | `Admin` gives administrator-level menus and pages. |

### 2.1 Who sees what (menu level)

| Area | Store User / Store Manager | Admin (User Type = Admin) | Super Admin | Cluster Manager | Financial Head |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Dashboard (`/`) | Redirected to Day Book | Yes | Yes | Redirected to Financial Summary | Yes |
| Day Book | Yes | Yes | Yes | No | Yes |
| Financial Summary | Yes | Yes | Yes | Yes | Yes |
| Booking, Rent Out, Security, Revenue reports | Yes | Yes | Yes | Yes | Yes |
| Income | Yes | Yes | Yes | No | Yes |
| All Expenses | Yes | Yes | Yes | No | Yes |
| Record Expense | No | Yes | Yes | No | Yes |
| Sales (Invoices, Invoice Return) | Only if the user's email is on the sales/inventory access list | Yes | Only if User Type = Admin, or on the access list | No | No |
| Inventory (Items, Transfer Orders, Store Orders, etc.) | Only if on the access list | Yes | Only if User Type = Admin, or on the access list | No | No |
| Sales & Inventory reports (Sales, Sales by Invoice/Group, Inventory) | Only if on the access list | Yes | Yes | Yes | Yes |
| Purchase | No | Yes | Only if User Type = Admin | No | Yes (URL access) |
| Close Report | No | Yes | No | No | Yes |
| Admin Close | No (unless location is 102) | Yes | Only if User Type = Admin | No | Yes |
| Late Closures | No | Yes | Yes | No | Yes |
| Manage Users / Stores | No | Yes | Menu shows, but see note | No | No |

**Notes on the table**
- **Super Admin** accounts show the menus for Manage Users and Late Closures, but the Manage Users pages and Manage Stores page open only when the account's User Type is **Admin**. Give Super Admins User Type = Admin if they need those pages.
- **Access list:** Sales and Inventory menus appear for Admin users and for the email accounts listed in the system's sales/inventory access configuration. Ask your Administrator whether your store is on that list.
- **Warehouse menus:** some menus (Item Groups, Inventory Adjustments, Reorder Alerts, Inactive, Purchase, stock pages) also look for a User Type called "warehouse". The Add User form does not offer that option, so only accounts set up that way see those menus.
- **Cluster Managers** see only the Financial Summary and the reports listed above (pages outside that list redirect to the Financial Summary). In the store selector they see only the stores allocated to them.

### 2.2 Important: menu hiding is not the same as page protection
Hiding a menu item does not block the page itself. Many pages can be opened by typing their address, and the Daybook Guard (Section 4) is the main protection for store users. Do not treat a missing menu item as a security control.

---

## 3. Finding your way around: sidebar, header and shortcuts

### 3.1 The sidebar
- The sidebar is hidden. **Hover** over the left edge of the screen (or **tap** it on a touch screen) to open it. Move the mouse away to close it.
- The top of the sidebar has the RootFin logo, which takes you to the home page.
- Menus are grouped. Click a group heading (for example **Sales** or **Reports**) to expand it.

Menu structure for a store user (other roles see a subset):

| Menu item | Opens | Notes |
| :--- | :--- | :--- |
| Day Book | `/daybook` | Daily cash-bank ledger and closing. |
| Financial Summary | `/datewisedaybook` | Multi-store daybook summary. |
| **Sales** → Invoices | `/sales/invoices` | POS invoices. |
| **Sales** → Invoice Return | `/sales/returns` | Return invoices. |
| **Inventory** → Items | `/shoe-sales/items` | Individual sellable items. |
| **Inventory** → Item Groups | `/shoe-sales/item-groups` | Admin/warehouse only. |
| **Inventory** → Inventory Adjustments | `/inventory/adjustments` | Admin/warehouse only. |
| **Inventory** → Transfer Orders | `/inventory/transfer-orders` | Between warehouses and stores. |
| **Inventory** → Store Orders | `/inventory/store-orders` | Stock requests from stores. |
| **Inventory** → Reorder Alerts | `/inventory/reorder-alerts` | Admin/warehouse only. |
| **Inventory** → Inactive | `/shoe-sales/inactive` | Admin/warehouse only. |
| **Purchase** → Purchase Orders / Purchase Receives / Bills / Purchase Return / Vendors | `/purchase/...` | Admin, warehouse and Financial Head (see 2.1). |
| **Reports** → Booking Report, Rent Out Report, Security Report, Revenue Report, Sales by Invoice, Sales Report, Sales by Group, Inventory Report, Income & Expense | `/BookingReport`, `/RentOutReport`, `/securityReport`, `/Revenuereport`, `/reports/...` | See Section 12. |
| Income | `/income` | Record non-sales income. |
| Record Expense | `/record-expense` | Admin, Super Admin, Financial Head. |
| All Expenses | `/expenses` | Record and list expenses. |
| Dashboard | `/` | Admin, Super Admin, Financial Head. |
| Close Report, Admin Close, Late Closures | `/CloseReport`, `/AdminClose`, `/PendingDaybookClosures` | Admin and approvers. |
| Manage Users → Add New Store, Add New User, Existing Users, Reset Password | `/manage-users/...` | Admin. |

### 3.2 The header
- **Store / location selector** (top bar, on pages other than the dashboard). Admins, Cluster Managers and Financial Heads can pick a store here. Other users see only their store name.
- **Pending Requests** (bell icon, visible to Admins, Super Admins and Financial Heads): shows counts for **Late Daybook Closures** and **Inventory Adjustments** waiting for approval. Click an item to open that page.

### 3.3 Keyboard shortcuts
| Shortcut | What it does | Where it works |
| :--- | :--- | :--- |
| **C** then **R** (press one after the other, within 1 second) | Opens **New Sales Invoice** (`/sales/invoices/new`). | Anywhere outside a text box, for all roles except Cluster Managers and Financial Heads. |
| **Ctrl + N** or **Ctrl + O** | Opens a new invoice. | On the New Invoice screen. Some browsers may use these keys for their own purposes. |
| **Ctrl + I** | Opens the invoice list. | On the New Invoice screen. |
| **Enter** | Saves the form. (Shift+Enter and Ctrl+Enter do not.) | Several forms, including the stock and item forms. |
| **Esc** | Closes the open pop-up. | Record Expense. |

### 3.4 Barcode scanners
A USB barcode scanner works like a keyboard. Click the search box of an item field (POS, transfers, bills, purchase orders), scan the barcode, and the matching item is added. If the item has no stock, RootFin shows **"No stock available for …"**; if you try to add more than is in stock, it shows **"Cannot add more. Only N pcs available …"**.

---

## 4. The Daybook Guard (why a page is blocked)

The **Daybook Guard** protects the store's books. Before a guarded page opens, RootFin checks whether **yesterday's daybook** was closed.

### 4.1 What is guarded
Guarded pages (store users are checked; Admins, Super Admins, Cluster Managers and Financial Heads are not): Booking Report, Rent Out Report, Security Report, Revenue Report, Income, All Expenses, Record Expense, Cash Bank Ledger, Income & Expenses, Items, Item Groups, Inventory pages, Sales pages, Customers, and the sales/inventory reports.

**Not guarded:** Day Book, Financial Summary, Purchase pages, Close Report, Admin Close, Late Closures, Manage Users, Dashboard. (Day Book is the page where you fix the block.)

### 4.2 The two blocked messages
| Message on screen | Cause | What to do |
| :--- | :--- | :--- |
| **Access Blocked** – "…yesterday's daybook is not closed. Please close the daybook first to proceed." | Yesterday has no closing record at all. | Click **Close Yesterday's Day Book** (on the Day Book page). Enter yesterday's cash count and save (Section 5.4). |
| **Access Blocked** – "Your late daybook closure for yesterday is pending approval…" | Yesterday was closed late and is waiting for an Administrator. | Ask an Administrator to approve it in **Late Closures**. Then click **Check Status Again**. |

---

## 5. Day Book: recording and closing the day

**Page:** `/daybook` (menu: **Day Book**) · **Status:** Live

The Day Book is the store's daily ledger of cash, card/bank, UPI and Razorpay. Most lines are created automatically from POS invoices, rental data and the Income/Expense forms. The Day Book shows them and lets you close the day.

### 5.1 Reading the page
- **Date** – the day being shown. Today is the default.
- **Filters** – **All Categories** and **All Sub Categories** (drop-downs), to narrow the list.
- **Table columns** – Time, Invoice No., Customer Name, Category, Sub Category, Remarks, Amount, Total Txn, Discount, Bill Value, **Cash**, **Razorpay**, **Card/Bank**, **UPI**, Action.
- **Opening Balance** – carried forward from the previous closing.
- **Totals** row – sums for each payment column.

### 5.2 Categories and sub-categories
The Category filter lists: Booking, Rent Out, Refund, Return, Cancel, Income, Expense, Cash to Bank.

Common sub-categories (labels as shown in the filter):
- **Booking/rental:** Advance, Balance Payable, Security, Security Refund, Cancellation Refund, Compensation.
- **Sales:** Shoe Sales, Shirt Sales, Mixed Sales (Shoes & Shirts), Shoe Sales Return, Shirt Sales Return.
- **Expenses:** Office Expense, Electricity Charges, Store Rent, Salary / Salary Advance, Staff Welfare, Repairs & Maintenance, Dry Cleaning, Alteration, Courier Charges, Travel Exp, Fuel Exp, Internet Expense, Spot Incentive, Weekly Incentive, Asset Purchase, Write Off, and others.
- **Income:** Compensation from Cancellation, Compensation from Product Damage, Petty Cash Received.
- **Transfers:** Cash to Bank, Bank to Cash.

### 5.3 Editing a line
1. Find the line and click **Edit** in its row.
2. Change the amounts (cash, card/bank, UPI, Razorpay as needed).
3. Click **Save**. You will see **"Transaction updated."**

If the save fails you will see **"Update failed"** or **"Cannot update: missing transaction ID."** Report these to an Administrator.

> The page does not have a delete button. To remove a wrong entry, ask an Administrator.

### 5.4 Closing the day (Save & Finish Day)
Do this at the end of each trading day.

1. Open **Day Book**.
2. In the **Physical Cash Count** table, enter the number of notes/coins for each denomination:
   - **500, 200, 100, 50, 20, 10** (notes) and **Coins**.
   - The **DENOMINATION / QUANTITY / Physical Total** columns fill in as you type.
3. Check the **Cash Summary** panel:
   - **Closing Cash** – what the system calculated.
   - **Physical Cash** – what you counted.
   - **Difference** – the gap. Investigate any difference before closing.
4. Check **Razorpay, Card/Bank and UPI** totals against the terminal and UPI reports.
5. Click **Save & Finish Day**.
   - While the page is still syncing the button shows **Stabilizing...** and is disabled.
   - After it saves, the button shows **Saved & Finished**.
   - If you enter zero cash you will be asked to confirm: "Physical cash count is 0. Are you sure…".
6. To keep a copy of the day, use **Download Report** or **Export CSV**.

If you already saved the day, you will see **"Error: Data already saved for today."** This is normal.

### 5.5 Closing a missed day (late closure)
1. If the Daybook Guard blocks you (Section 4), click **Close Yesterday's Day Book** on the blocked screen. The Day Book opens on yesterday's date.
2. Enter yesterday's denomination count and check the totals (Section 5.4).
3. Click **Save & Finish Day**. The closure is saved as **pending approval**, and a PDF of the day is downloaded automatically.
4. Tell the Administrator. They approve it in **Late Closures** (Section 13.3).
5. Return to the Day Book and click **Check Status Again** (or reload the page). Once approved, the block is lifted.

> Late closures wait for approval. Today's closure is saved straight away as closed.

---

## 6. Financial Summary and daybook reports

**Page:** `/datewisedaybook` (menu: **Financial Summary**) · **Status:** Live

Use this page to see every daybook line for a date range across stores.

| Control | What it does |
| :--- | :--- |
| **From Date / To Date** | Sets the period. Both are needed. (Error: "Please select both from and to dates".) |
| **Category, Sub Category** | Narrows the lines. |
| **Store** (or **Store / Department**) | Filters to one store. Shows "No stores found" if there is no data. |
| **Export CSV** | Downloads the table. |
| **Print PDF** | Opens a printable version. |
| **Edit** (on a line) | Changes that line, then **Save**. |
| **Download attachment** (icon) | Downloads the receipt or file attached to a line. |

---

## 7. Income, expenses and cash/bank movements

### 7.1 Income
**Page:** `/income` (menu: **Income**) · **Status:** Live · **Guarded:** yes

Use it for money coming in that is not a POS sale or rental.

1. Choose **Store / Branch**.
2. Choose a **Category**:
   - **Compensation from Cancellation**
   - **Compensation from Product Damage**
   - **Petty Cash Received**
   - **Cash to Branch (Bank to Cash)**
3. Enter **Amount** and, if relevant, **Quantity**.
4. Enter the **Way of Payment** split: **Cash**, **Bank**, **UPI**. The three amounts must add up to the total.
5. Enter **Remarks** (required).
6. Click **Submit Income**.

Messages you may see: "Sum of cash, bank, and UPI must equal the total amount." · "Please enter a valid amount." · "Please enter a remark." · "Income recorded successfully!"

### 7.2 Expenses
**Page:** `/expenses` (menu: **All Expenses**; the Expenses page is also titled **Expenses**) · **Status:** Live · **Guarded:** yes

1. Choose **Store**, **Category** and **Sub Category** (lists include Store Rent, Electricity Charges, Staff Welfare, Repairs & Maintenance, Courier Charges, Travel Exp, Fuel Exp, Salary/Salary Advance, Office Expense and more).
2. Enter **Amount**.
3. Enter the **Way of Payment** split: **Cash**, **Bank**, **UPI** (must equal the amount).
4. **Attachment is required** for an expense. Upload the bill or receipt.
5. Enter **Remarks** (required).
6. Click **Submit Expense**.

**Set Expense Limit** (on the same page): sets a spending limit (target amount) for a store and category, optionally for a sub-category. Use it to plan budgets. It shows **"Expense limit saved successfully!"** or **"Expense limit updated successfully!"**.

### 7.3 Record Expense (direct and indirect)
**Page:** `/record-expense` (menu: **Record Expense**) · **Status:** Live · **Access:** Admin, Super Admin, Financial Head

- **List page**: filter by **Store**, **Expense Type** (All / Direct / Indirect), **Payment Type** (All / Cash / Bank / UPI / Split), and dates. Export with **Download CSV**. Search box: "Search category, branch, remarks…".
- **New Expense** opens the form. Use the **Direct Expense / Indirect Expense** switch at the top:
  - **Category** (searchable), **Branch**, **Amount**.
  - **Way of Payment**: UPI, Bank Account or Cash, with **Bank Account** selection where needed.
  - **Attachment**: up to 15 images. Large images are compressed automatically.
  - **Remarks**.
  - Click **Save Expense**.

### 7.4 Cash/bank transfers (Cash Bank Ledger)
**Page:** `/CashBankLedger` · **Status:** Live, but **not in the menu**

Records **Cash to Bank** or **Bank to Cash** with an amount and remarks. Open it by typing the address. The same transfers can also be recorded as **Cash to Bank** under Expenses and **Bank to Cash** under Income.

### 7.5 Income & Expenses (single form)
**Page:** `/Income&Expenses` · **Status:** Live, but **not in the menu**

A single form with **Income** or **Expenses** selected at the top. Fields: Category, Amount, Quantity (income), Way of Payment, Remarks. Submit with **Submit**.

---

## 8. Sales: invoices, POS billing and returns

### 8.1 The invoice list
**Page:** `/sales/invoices` (menu: **Sales → Invoices**) · **Status:** Live · **Guarded:** yes

- **New Invoice** – opens the New Invoice screen.
- **View Returns** – opens the return list (Section 8.4).
- **Date Filter** – **From** / **To** and **Clear**. Shows "📅 Filtered" when active.
- **Search** – "Search by invoice #, customer name, or order #…".
- **Columns:** Date, Invoice #, Order Number, Customer Name, Invoice Status, Return Status, Invoice Amount, Balance, Branch.
- **Return status badges:** NOT RETURNED, PARTIALLY RETURNED, FULLY RETURNED.
- Click a row to open it.
- **Delete** (row action): removes the invoice. Store users can delete only invoices from their own store, and the system reverses the stock on delete. If the system refuses, you see **"Cannot delete invoice: …"**.

### 8.2 Creating a POS invoice
**Page:** `/sales/invoices/new` · **Status:** Live · **Open:** press **C** then **R**, or **New Invoice**

**Step 1 – Customer and invoice details**
- **Customer Name** (required) – type or pick an existing name. Customers are entered on the invoice itself; there is no full customer master yet (Section 16).
- **Phone Number** – used for WhatsApp.
- **Invoice Number** (required) – generated automatically (see 8.6).
- **Invoice Date**.
- **Branch** – the store the sale belongs to.
- **Sales Person** (required) – select, or click **Add New Sales Person** (name and Employee ID). Remove a sales person with the delete icon (confirmation required).
- **Category** – for example Income.
- **Sub Category** – **Shoe Sales**, **Shirt Sales** or **Mixed Sales** (shoes and shirts on one invoice). You can also type a custom sub-category.

**Step 2 – Items**
- Click the **item search** box and type the name or SKU, or **scan the barcode**.
- **Add Row** adds an empty line. **Add Bulk Items** / **Add Items in Bulk** opens a panel: search, tick items that have stock, see **Selected Items** and **Total Quantity**, then **Add Items**.
- Each line has: Item description, Size, Sub Category, Remarks, Quantity, Rate, Tax, Amount and a remove (×) icon.
- Items with no stock show **No Stock**.
- The rate fills in from the item. The screen notes "All price exclude local tax."

**Step 3 – Payment**
- Choose one payment method: **Cash**, **UPI**, **Card / Bank**.
- Or choose **SPLIT** and enter amounts for **Cash**, **Card** and **UPI** (the split must add up to the total).
- You must select a payment method unless you use SPLIT. Otherwise you see **"Please select a payment method"**.

**Step 4 – Discount and totals**
- **Discount** – enter the discount amount in the Discount box.
- The summary shows **Sub Total**, **Discount** and **Total** (₹).

**Step 5 – Save**
- Click **Save & Send to Whatsapp**. The invoice is saved, and WhatsApp opens with the invoice details. If your browser blocks the pop-up you see "WhatsApp redirect was blocked by your browser pop-up blocker."
- Stock is reduced in the background after the invoice is saved.

**Shortcuts on this screen:** Ctrl+N / Ctrl+O (new invoice), Ctrl+I (invoice list).

### 8.3 Invoice detail
**Page:** `/sales/invoices/:id` · **Status:** Live

| Button / control | What it does |
| :--- | :--- |
| **← Back to Invoices** | Returns to the list. |
| **Print** | Prints the invoice. |
| **Return** | Starts a return for this invoice (8.4). If the invoice is already fully returned, RootFin refuses with "…already been fully returned and cannot be returned again." |
| **View Return** | Opens the return invoice. Shown when the invoice has a return. |
| **Edit** | Opens the invoice in the editor (8.2). |
| Share / copy link | Copies the invoice link. |
| Email / SMS | **Not built yet** – they show "Email functionality will be implemented" or "SMS functionality will be implemented". |

The header shows **PAID**, **FULLY RETURNED** or **PARTIALLY RETURNED** where relevant.

### 8.4 Invoice returns
**Create:** from an invoice, click **Return**. **Review:** `/sales/returns` and `/sales/invoices/returns`. **Status:** Live.

1. Open the original invoice and click **Return**.
2. Select the items you are returning and set **Return Qty**.
   - Only items marked **Returnable** can be selected. Others show "This item cannot be returned as it is not marked as returnable."
   - Items that are already fully returned are not offered again.
3. Enter the **Reason for Return** (required) – for example "Damaged product", "Wrong item" or "Customer request".
4. Choose the **Refund Payment Method**: **Cash** or **Razorpay**.
5. Check **Return Summary** (Items to Return and Return Amount).
6. Click **Create Return Invoice**. RootFin creates a return invoice with its own number and shows it ("Return invoice created: …").

**Return list** (`/sales/returns` and `/sales/invoices/returns`): columns Date, Return # (or Invoice #), Original Invoice, Customer, Reason, Sub Category, Return Amount, Branch. Search by return #, customer or original invoice #. Date filter and pagination are on the page. The list page can also delete a return (confirmation required).

### 8.5 Other sales pages
**Customers** (`/sales/customers`), **Sales Orders** (`/sales/orders`), **Delivery Challans** (`/sales/delivery-challans`), **Payments Received** (`/sales/payments-received`) and **Credit Notes** (`/sales/credit-notes`) are not connected yet. See Section 16.

### 8.6 Invoice numbering
Admins control numbering under the **Invoice Settings** button on the New Invoice screen:
- **Series**: *Automatically generate sequential invoice numbers* (recommended) or *Enter invoice numbers manually*.
- **Prefix** (for example `INV-`), **Next Number**, and **Restart numbering yearly** (resets at the start of each fiscal year).
- Changing to manual numbering asks you to confirm first. Use **Save Changes**.

---

## 9. Items, item groups and stock

Items are the things you sell and buy. An **item** is one sellable variant (for example, Size 9 Black). An **item group** is the parent product that holds the variants (for example, "Oxford Leather Shoe – Brown").

### 9.1 Items list
**Page:** `/shoe-sales/items` (menu: **Inventory → Items**) · **Status:** Live · **Guarded:** yes

- **New Item** – create an item.
- **Search** – "Search by name or sku".
- **Columns:** Name, SKU, Stock on Hand, Reorder Level, Group.
- **Previous / Next** – pagination.
- **Delete** – tick the rows, click Delete, confirm with **Continue**, then **Final Confirmation** lists the items to be deleted. Use **Back** to cancel.
- **Inactive** (menu) – see 9.6.

### 9.2 Creating a single item
**Page:** `/shoe-sales/items/new` · **Save button:** **Save Item** (existing items: **Update Item**)

1. **Basic information**: Item Name, Category (Shoe Sales, Shirt Sales, Other, or a Custom Category), Size, SKU (auto-generated or type your own – duplicates are refused: "SKU already exists"), HSN code, Manufacturer and Brand (use **Add Manufacturer** and **Add Brand** if they are not listed), Unit.
2. **Variant attributes** and **Product Images** (up to 15 images, 5 MB each).
3. **Sales details**: tick **Sellable**, enter the selling price, and tick **Price includes GST** if the price already has tax. The **Price Breakdown** shows the total and price with GST.
4. **Purchase details**: tick **Purchasable** and enter the cost price.
5. **Inventory & tracking**: set the **Reorder Point** (the stock level that triggers an alert; zero means no alert) and tick **Track Inventory**.
6. **Tax**: choose a tax preference and rate. A non-taxable item needs an **exemption reason**.
7. Click **Save Item**.


### 9.3 Item group
**List:** `/shoe-sales/item-groups` · **Create:** `/shoe-sales/item-groups/new` · **Detail:** `/shoe-sales/item-groups/:id` · **Status:** Live

**Create an item group** – the group holds the attributes (for example "Size" and "Color") and generates every variant combination:
1. Enter **Item Group Name** (required), **SKU**, **Description**, **Category** and **Tax Preference**. (When you start a new group, RootFin asks "Do you want to create a single item?" Choose **Yes** to create one item in the Items section, or **No** to stay here and create group items.) For non-taxable groups enter the **Exemption Reason**. Choose **Default Tax Rates** and tick **Price Includes GST** if applicable.
2. Under **Create Attributes and Options**, click **+ Add more attributes**. For each attribute enter the **Attribute** name (for example "Size") and its **Options** (for example 7, 8, 9, 10).
3. Choose the **Item Type**: **Sellable** and/or **Purchasable**.
4. Click **Generate SKU** to create the variant rows. Use **COPY TO ALL** to fill a field (HSN, reorder point) for every row. **Clear** removes the rows.
5. Adjust any row (prices, reorder point, SKU). Duplicate SKUs within the group, or SKUs that already exist, are refused with a message listing them.
6. **Manufacturers and brands**: **Manage Manufacturers** and **Manage Brands** open panels to add new ones.
7. Click **Save Item Group** (existing groups: **Update Item Group**).

**Item group detail** – buttons: **Edit**, **More** → **Mark as Inactive**, **Delete**. The page lists:
- **Primary Details** (name, type, attributes, unit, tax preference, valuation method).
- **Items in Group** – each variant with Cost Price, Selling Price, Stock on Hand, Reorder Point and **Edit Variant** (opens the item).
- **Opening Stock** – choose a **Month**, enter the opening stock for each item and warehouse, then **Save Opening Stock**. Use this to set opening balances. The message "No changes to save" means no values changed.
- **Delete Item Group** – deletes the group and all its items (confirmation: "This action cannot be undone…"). Use **Mark as Inactive** if you may need it again.

### 9.4 Item detail pages
- **Standalone item** – `/shoe-sales/items/:itemId`. Buttons: **Edit**, **Mark as Inactive**, **Delete**, **Refresh Stock**, **Add Stock Locations** (Warehouse Name plus physical stock per warehouse). Shows Pricing, Status (Sellable / Purchasable / Returnable), Details, Inventory, Accounts, Stock Locations and History.
- **Item in a group** – `/shoe-sales/item-groups/:id/items/:itemId`. Buttons: **Edit**, **More** → **Clone Item**, **Mark as Inactive**, **Move to another group**, **Remove from Group**, **Delete**. Shows Stock on Hand, Available for Sale, Committed Stock, Accounting Stock and Physical Stock per warehouse. **Show Inactive Warehouses** reveals warehouses that are no longer active.
- **Returnable** – the **Mark as Returnable** switch controls whether the item can be returned on an invoice (Section 8.4).

### 9.5 Stock per item
- `/shoe-sales/items/:itemId/stocks` and `/shoe-sales/item-groups/:id/items/:itemId/stocks` – **Admin and warehouse users only.**
- Table: **Warehouse**, **Physical Stock**, **Opening Stock Value Per Unit**, **Action**. Use **+ New Row** to add a warehouse (**Select Store**), **COPY TO ALL** to fill every row, and **Save**.
- Pressing Enter in these forms saves them.

### 9.6 Inactive items
**Page:** `/shoe-sales/inactive` (menu: **Inventory → Inactive**) · **Admin and warehouse users**

Lists inactive **groups**, **standalone items**, **items inside groups**, and **vendors**, each with a link to its page (**Go to Groups**, **Go to Items**, **Go to Vendors**). Use the activate option on the row to bring an item back ("Item activated successfully").

### 9.7 Price lists
**Page:** `/shoe-sales/price-lists` · **Status:** Not connected yet (see Section 16).

The screens let you define markups or markdowns (All Items or Individual Items), rounding (nearest whole number, decimal places, round-off values) and a description. **The price lists are not saved or used at the till yet.** Do not rely on them for pricing.

---

## 10. Inventory movements: adjustments, transfers, store orders and reorder alerts

### 10.1 Inventory adjustments
**Pages:** `/inventory/adjustments` (list), `/inventory/adjustments/new` (create), `/inventory/adjustments/:id` (view) · **Status:** Live · **Admin and warehouse users**

Use adjustments to correct stock after a physical count, damage or loss.

**Statuses:** *Draft* → *Pending Approval* → *Adjusted*.

**Create an adjustment**
1. **Mode of adjustment**: **Quantity Adjustment** (change units) or **Value Adjustment** (change value).
2. **Reference Number** – generated automatically (**Generate new reference number** icon to refresh).
3. **Date**, **Account**, **Reason**, **Branch / Warehouse**, **Description** (max 500 characters).
4. **Reasons** available: Stock Taking, Damage, Loss, Theft, Sales Return, Inventory Revaluation, Other.
5. **Item Details**: pick items, enter **Quantity Adjusted** (use **+10** or **-10** style values), see **Quantity Available** and **New Quantity on Hand**. For value adjustments enter **Unit Cost** and **Value Adjusted**. **Add New Row** and the row delete icon manage lines.
6. Click one of:
   - **Save as Draft** – keeps it for later; no stock change.
   - **Submit for Approval** – sends it to a Super Admin (appears under Pending Requests).
   - **Convert to Adjusted** – Super Admins only; applies the stock change immediately.

**List:** **New Adjustment**, search "reference number, reason, description, or warehouse", and delete. Deleting an adjustment that has already been applied reverses its stock first (the warning says so).

**Detail:** **Edit**, **PDF/Print**, and **Show PDF View**.

### 10.2 Transfer orders (between warehouses and stores)
**Pages:** `/inventory/transfer-orders` (list), `/inventory/transfer-orders/new` (create), `/inventory/transfer-orders/:id` (view) · **Status:** Live

**Statuses:** *Draft* → *In Transit* → *Transferred*.

**Create a transfer**
1. **Transfer Order #** (auto), **Date**, **Reason** (describe why).
2. **Source Warehouse** and **Destination Warehouse** (they must be different: "Source and destination warehouses cannot be the same"). Use the **swap** icon to reverse them.
3. **Items**: scan or search, enter the **Transfer Quantity**. The panel shows **Current Availability**, **Source Stock** and **Destination Stock**. You cannot transfer more than the source has. **Bulk Add Items** adds many at once.
4. Choose one of:
   - **Save as Draft** – saves the order for later. A draft does not count as in transit.
   - **Initiate Transfer** – marks it **In Transit**. Disabled if any quantity is more than the source stock.
   - **Complete Transfer** – Admins only; marks it **Transferred** directly, without waiting for the destination to receive it.

**Receive a transfer (destination store)**
1. Open the order from **Transfer Orders** (it must be In Transit and addressed to your warehouse).
2. Click **Start Scanning**, then scan each item with the barcode scanner. The **Scanning Progress** panel shows Quantity and Scanned for each line. **Reset** clears the scan.
3. The main button shows **Scan All Items First** until every item is scanned in full. When every line matches, it shows **Receive**. Click it and confirm: "Are you sure you want to receive this transfer order? This will update the stock in your warehouse."
4. The stock is updated at both ends. You see "Transfer order received successfully! Stock has been updated."

Other buttons on the view page: **Edit**, **PDF/Print**, **Show PDF View**, **Customize**, **Stop Scanner**.

You can only receive orders that are In Transit and addressed to your warehouse.

### 10.3 Store orders (stock requests from stores)
**Pages:** `/inventory/store-orders` (list), `/inventory/store-orders/new` (create), `/inventory/store-orders/:id` (view) · **Status:** Live

**Statuses:** *Pending* → *Approved* (becomes a transfer) or *Rejected*; then *Transferred*.

**Store user – create a request**
1. Click **+ Create Store Order**.
2. **Order Number** (auto), **Date**, **Store Warehouse** (your store, select it), **Destination Warehouse** (always the main Warehouse), **Reason** (describe why you need the stock).
3. Add items with **Add Row** and enter **Quantity Requested** (the screen shows **Current Stock**).
4. Click **Submit Order**. (When editing: **Update Order**.)

**Warehouse/Admin – decide**
1. Open the pending request and check the **Quantity Requested** against **Current Stock**.
2. Click **Accept & Create Transfer Order**. It creates a transfer order that is set to **In Transit** ("Store order approved successfully! Transfer order created and set to 'In Transit'."). If the warehouse lacks stock you see "Insufficient stock in Warehouse".
3. Or click **Reject** and confirm. Rejected orders cannot be undone.

Buttons on the list: **Create Store Order**, **Order period** (filter), **All orders / Pending**, **Clear**, and delete for unwanted orders (confirmation required).

### 10.4 Reorder alerts
**Page:** `/inventory/reorder-alerts` (menu: **Inventory → Reorder Alerts**) · **Status:** Live · **Admin and warehouse users**

- The system creates an alert when a stock movement (for example a sale or a transfer) brings an item to or below its **Reorder Point**. Items with a reorder point of zero do not alert.
- Tabs: **Active Alerts** and **Resolved**.
- Search: "Search by SKU, product name, category, or location…".
- Columns: Item Details, Warehouse Location, Current Stock, Reorder Point, Actions.
- Row actions (icon buttons): **Resolve** (marks it resolved) · **Notify** (sends a notification) · **Delete** (confirmation: "Delete this alert?").
- **Test Email** (top right) opens a dialog: enter an address and click **Send** to test the email settings. You see "Test email sent successfully!" or "Failed".

---

## 11. Purchasing: vendors, orders, receives, bills and vendor credits

The purchase cycle: **Purchase Order** (what you ordered) → **Purchase Receive** (what arrived) → **Bill** (what the vendor charges) → **Payment** (what you paid). **Vendor Credit** handles returns and price reductions.

**Access:** Admin, Super Admin, Financial Head (menu); purchase pages are reachable by address for other logged-in users. Purchase pages are not blocked by the Daybook Guard.

### 11.1 Vendors
**List:** `/purchase/vendors` · **Create:** `/purchase/vendors/new` · **Detail:** `/purchase/vendors/:id` · **Status:** Live

- **New Vendor**, **Export CSV**, search "Search vendors". Columns: Name, Company Name, Email, Work Phone, GST Treatment, Unused Credits.
- **Create / edit a vendor:** Primary Contact (Salutation, First Name, Last Name, Email, Work Phone, Mobile), **Company Name**, **GSTIN / UIN** (with **Get Taxpayer details**), **GST Treatment**, **Source of Supply**, **Currency**, **Payment Terms**, **TDS**, **MSME** (tick if the vendor is MSME-registered), **Billing Address**, **Shipping Address** (or **Copy billing address**), **Bank accounts** (**+ Add New Bank**), **Documents** (15 files, 5 MB each), **Enable Portal?**. Click **Save** (edit mode: **Update**).
- **Vendor detail** shows addresses, tax information, contact persons and bank details. Its tabs are **Bills** (filter Status: All / Open / Overdue / Paid, **+ New**), **Bill Payments**, and Activity with comments.
- **Buttons:** **Edit**, **New Transaction**, **More** → **Mark as Inactive** (confirmation), **Delete Vendor** (confirmation), **Print / Save as PDF**, **Export Details**, **Send Email** (opens your email app addressed to the vendor).
- **Invite to Portal** only shows a message. No invitation is sent (Section 16).

### 11.2 Purchase orders
**List:** `/purchase/orders` · **Create:** `/purchase/orders/new` · **Detail:** `/purchase/orders/:id` · **Status:** Live

**Statuses:** *Draft* → *Sent* → *Received* (a *Cancelled* status also exists in the data).

- **+ New Order** (or **Create New Purchase Order**). **In Transit Receives** links to the receives list.
- **Create:** **Vendor**, **Purchase Order#** (must be unique: "already exists. Redirecting to existing order"), **Reference#**, **Date**, **Delivery Date**, **Payment Terms** (Due on Receipt, Net 7, Net 15, Net 30), **Shipment Preference** (Standard, Express, Overnight), **Delivery Address** (a warehouse), items (**Add New Row**, **Add Items in Bulk**, with Account, Size, Quantity, Rate, Discount, Tax, Amount), **Discount Account**, **TDS**, **TCS**, **Adjustment**, **Customer Notes**, **Terms & Conditions**, **Attach Files** (15 files, 5 MB each).
- **Buttons:** **Save as Draft** or **Save and Send**.
- **List actions:** search "Search by order number…" and send an order to the vendor.
- **Detail:** **Edit**, **PDF/Print**. Sending shows "Purchase order sent successfully!".

### 11.3 Purchase receives (goods received)
**List:** `/purchase/receives` · **Create:** `/purchase/receives/new` · **Detail:** `/purchase/receives/:id` · **Status:** Live

**Statuses:** *Draft*, *In Transit*, *Partially Received*, *Received*. The status updates automatically: all items received → Received; some received or in transit → Partially Received; everything in transit → In Transit.

- **+ New Receive** – start a receive.
- **Create:** **Vendor Name**, **Purchase Order#** (pick the order to load its items), **Purchase Receive#**, **Received Date**. For each line enter **Ordered**, **Received**, **In Transit** and **Quantity to Receive**. Notes are optional. Attachments: 15 files, 5 MB each.
- **Buttons:** **Save as Draft** or **Save as Received**. Edit mode: **Update Draft** or **Update as Received**.
- **Detail buttons:** **Edit**, **PDF/Print**, **Mark as In Transit** (for goods still on the way), **Delete**, and **Convert to Bill** (creates a bill from this receive; if a bill already exists you are sent to it).

### 11.4 Bills (vendor invoices)
**List:** `/purchase/bills` · **Create:** `/purchase/bills/new` · **Detail:** `/purchase/bills/:id` · **Status:** Live (with some buttons not built yet)

**Statuses shown:** *Draft*, *Unpaid*, *Overdue*, *Completed*.

- **New Bills** – create a bill.
- **Create:** **Vendor Name**, **Bill Date**, **Bill#**, **Due Date**, **Order Number** (link to a purchase order), **Source of Supply**, **Destination of Supply** (Branch or Warehouse), **Item Details** (Size, Quantity, Rate, Tax, Amount; tick **✓ Eligible For ITC** where it applies), **Discount**, **Apply after tax**, **TDS**, **TCS**, **Adjustment**, attachments (5 files, 10 MB each). Click **Save**.
- **Bill summary** shows Sub Total, Total Tax Amount, and the total in INR.
- **Mark as Received** – creates the purchase receive for the selected bills, which **increases stock**. Requires a linked purchase order. **Undo Receive** reverses it and **decreases** stock.
- **Record Payment** (on a bill) – enter **Payment Amount**, **Payment Date**, **Payment Method** (Cash, Bank Transfer, Cheque, Credit Card), then **Record Payment**.
- **Bulk Update** – change the status of the selected bills (the status list includes **No change** and **Closed**).
- **Delete** – asks which effects to undo: *Reverse any payments made*, *Reverse accounting journal entries*, *Reduce billed amounts in Purchase Orders*.
- **Bill detail:** **Edit**, **Download PDF**, **Delete**, **Show PDF View**. Clicking the status badge on a **Draft** bill changes it to **Completed**.

Bulk actions for **Email**, **Download**, **Record Bulk Payment** and **Link to PO** show "… To be implemented" (Section 16).

### 11.5 Payments made
**Page:** `/purchase/payments` · **Status:** Not connected yet. Record vendor payments on the bill instead (Section 11.4).

### 11.6 Vendor credits (purchase returns and debit notes)
**List:** `/purchase/vendor-credits` (menu: **Purchase Return**) · **Create:** `/purchase/vendor-credits/new` · **Detail:** `/purchase/vendor-credits/:id` · **Status:** Live

- **New** – create a vendor credit.
- **Create:** **Credit Note#** (starts with `CN-`), **Vendor**, **Branch / Warehouse**, **Order Number**, **Vendor Credit Date**, **Subject** (up to 250 characters), **Reverse charge** (tick if it applies), items (Account, Size, Quantity, Rate, Tax, Amount), **Notes**, **Upload File** (5 files, 10 MB each), **Sub Total**, **TDS**, **TCS**, **Adjustment**.
- **Buttons:** **Save as Draft** or **Save as Open**.
- **Detail:** **Edit**, **Download PDF**, and the **Applied to Bills** and **Unused Credit** figures.
- **Credit number preferences:** use **Configure Credit Note Number Preferences** to set the prefix, next number and series, choose whether to restart numbering each fiscal year, or enter numbers manually.

---

## 12. Reports

Most reports have **Export CSV** and **Print PDF**. Date ranges are required. Several reports ask you to set the filters and then press a fetch button (for example **Fetch Data** or **Fetch Report**).

| Report | Page | Filters | What it shows | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Booking Report** | `/BookingReport` | From, To | Bookings per day: number of bills, quantity, advance, bill value. From the rental system. | Live (read only) |
| **Rent Out Report** | `/RentOutReport` | From, To | Rent-out lines per day (quantity, bill value) with the payment split (cash, Razorpay, card/bank, UPI). From the rental system. | Live (read only) |
| **Security Report** | `/securityReport` | From, To, Store | Security deposits received and refunded, with the difference. | Live |
| **Revenue Report** | `/Revenuereport` | From, To, Category (All / Booking / Rent Out) | Income by date and sub-category. | Live |
| **Sales by Invoice** | `/reports/sales-by-invoice` | From, To, Store; plus Category, Size, Item SKU, Customer (**Clear all Filters**) | Summary tiles (Total Invoices, Total Sales, Total Items, Avg Invoice Value) and every invoice line. | Live |
| **Sales Report** | `/reports/sales` | From, To, Store, Report Type | Sales Summary, Payment Breakdown, Sales by Category, Top Sales Persons, Sales by Item, Return Summary, Returns by Reason. | Live |
| **Sales by Group** | `/reports/sales-by-group` | From, Store | Units sold by item group and size. Click **Fetch Report**. | Live |
| **Inventory Report** | `/reports/inventory` | Store, Report Type, Category, Select Month, End Date | Inventory summary and value, stock by warehouse, opening stock, stock in/out and closing stock. | Live |
| **Income & Expense** | `/reports/income-expense` | From, To, Categories, Store/Department | Income and expense lists with totals and Net Difference. Click **Fetch Data**. | Live |
| **Financial Summary** | `/datewisedaybook` | From, To, Category, Sub Category, Store | Every daybook line (Section 6). | Live |
| **Close Report** | `/CloseReport` | Select Date | Each store's closing: bills, bank, cash, close cash, difference and status. Filters: **All**, **Not Closed**, **Lately Closed**, **Match**, **Mismatch**. | Live (Admin and Financial Head) |
| **Day Book (daily)** | `/daybook` | Date | Section 5. | Live |

---

## 13. Administration: dashboard, closing approvals, stores and users

### 13.1 Dashboard
**Page:** `/` · **Access:** Admin, Super Admin, Financial Head

- **Store** (drop-down, **All Stores** by default) and **From Date / To Date**.
- **Refresh Live Data** (refresh icon) and **Reset to All Stores** (reset icon).
- **KPI cards:** **Total Income** (with Cash, Card/Bank, UPI), **Returnable Income** ("Total returnable income held"), **Total Expenses**, **Net Difference**.
- **Store Financial Ranking** – income and expense per store. Filter by **Daybook Status**: **All**, **Closed**, **Not** (not closed), **Late**.
- **Quick Overview** – counts for **Reorder Alert**, **Purchase Order** and **Late Closure**. Click one to open its page.
- A chart with **Income / Expense** toggles.

### 13.2 Admin Close (record a closing on behalf of a store)
**Page:** `/AdminClose` · **Access:** Admin, location 102, Financial Head

Use this when a store cannot close its own day (for example power cut or staff absence). The closing is saved straight away as **closed**.

1. Choose **Location**.
2. Choose **Cash Date**.
3. Enter the **calculated closing cash**, the **physical cash counted**, and the **Bank** amount.
4. Click **Save Close**. When editing an existing close the button reads **Update Close**.
5. "Please fill in all fields." means one of the fields is empty.

### 13.3 Late Closures (approve closings)
**Page:** `/PendingDaybookClosures` (menu: **Late Closures**) · **Access:** Admin, Super Admin, Financial Head

1. The list shows each pending store closure with **System Cash**, **Physical Cash** and **Bank**.
2. Check the difference, then click **Approve Closure**.
3. The closure becomes closed, and the store can open its guarded pages (Section 4).

"No pending closures request found." means nothing is waiting.

### 13.4 Close Report
Covered in Section 12.

### 13.5 Stores and users (Admin)
Routes under `/manage-users/` and `/ManageStores` are open to accounts whose User Type is **Admin** (see Section 2.1).

**Add New Store** (`/manage-users/add-store`): **Store Name**, **Email Address**, **Phone Number**, **GST Number**, **Loc Code**, **Store Address**, **Password** and **Confirm Password** (at least 6 characters). The button reads **SAVE USER**. The store's email and password are the store's login.

**Add New User** (`/manage-users/add-user`):
- **User Role** – Store User, Store Manager, Cluster Manager, Financial Head, Admin, Super Admin.
- **User Name**, **User Type** (Normal or Admin).
- **Assign Stores** – required for a Cluster Manager ("Please assign at least one store for Cluster Manager role.").
- **Email Address**, **Password**, **Confirm Password**.
- Click **SAVE USER**.

**Existing Users** (`/manage-users/existing-users`):
- Lists users by role ("MANAGE EXISTING USERS"). The **View details** icon shows email, phone, address and assigned stores.
- **Edit User** opens the edit form (`/manage-users/edit-user/:id`). Its button is **Update User**. You can change the role, store, user type, contact details, email and password (leave the password blank to keep it).
- **Delete** opens a **DELETE USER** confirmation: "Are you sure you want to delete … This action cannot be undone."

**Manage Stores** (`/ManageStores`): a table of all stores (**Store Name, Email, Phone, GST, Address, User Type, Role, Actions**). The edit icon opens **Edit Store** with **Update Store**. **Create Store** adds a new one. The page also has a **Reset User Password** section (Section 13.6).

### 13.6 Reset a password (Admin)
**Page:** `/manage-users/reset-password` · **Access:** Admin only

1. Choose the user or store (type an email or username).
2. Enter **New Password** and **Confirm Password** (at least 6 characters).
3. Click **RESET PASSWORD**. Tell the user their new password through a secure channel.

---

## 14. Daily end-of-day checklist

Work through this list at closing time.

1. Make sure every POS invoice for the day has been saved (none left on screen).
2. Make sure every rental pickup and return is in the system.
3. Run the card terminal and UPI reports and note the totals.
4. Count the physical cash by denomination on the **Day Book** page.
5. Check that **Difference** in the Cash Summary is zero, or write a reason in Remarks.
6. Click **Save & Finish Day**. Wait until the button shows **Saved & Finished**.
7. Download the day's report if your store needs a paper copy.
8. Put the cash in the safe and log out.

If step 6 fails or the day is not closed, the next morning the store will be blocked (Section 4). Fix it on the Day Book page with **Close Yesterday's Day Book**.

---

## 15. Troubleshooting

**The page says "Access Blocked" and "yesterday's daybook is not closed."**
Yesterday has no closing. Open **Day Book**, click **Close Yesterday's Day Book**, enter the count and click **Save & Finish Day**. See Section 5.5.

**The page says "Access Blocked" and "pending approval."**
The late closure is waiting for an Administrator to approve it in **Late Closures**. After approval click **Check Status Again**.

**I saved the day by mistake / "Error: Data already saved for today."**
The day is already closed. Ask an Administrator to correct it.

**A customer's UPI payment went through, but the sale does not show.**
Check the UPI reference (UTR) in your merchant or soundbox app. Tell your Administrator with the UTR so the record can be corrected. Do not record the same payment twice.

**I entered a wrong amount in the Day Book.**
Click **Edit** on the line, correct the amounts and click **Save**. There is no delete on this page; ask an Administrator to delete a line.

**A barcode does not scan at the counter.**
Click the item search box first, then scan. If the scan still fails, type the SKU or item name and pick the item. Check that the barcode is set on the correct size/colour variant under **Inventory → Items**.

**"No stock available" or "Cannot add more."**
The item has no stock or not enough for the quantity. Check **Stock on Hand** on the item page, or ask the warehouse to transfer stock (Section 10.2).

**"SKU already exists."**
Choose another SKU, or leave the field blank to auto-generate one.

**The invoice cannot be deleted: "Cannot delete invoice: …".**
Read the message. Store users can delete only their own store's invoices. Ask an Administrator if the invoice must go.

**"You can only receive transfer orders that are in transit and destined to your warehouse."**
Only the destination store can receive a transfer, and only after it is set to In Transit.

**The Receive button says "Scan All Items First".**
Scan every item on the transfer in the full quantity before receiving (Section 10.2).

**WhatsApp did not open after saving an invoice.**
Allow pop-ups for RootFin in your browser and save again, or copy the invoice link from the invoice page.

**"Please allow popups for this site to download PDF."**
Allow pop-ups for RootFin, then click **Download PDF** again. You can also use **Print**.

**I cannot see a menu I need.**
Your role or User Type may not include it (Section 2). Ask an Administrator.

**I forgot my password.**
An Administrator must reset it (Section 13.6).

---

## 16. Pages that are not finished

Do not rely on these for real records until they are marked as complete.

**Not connected yet (look usable, do not save to the server):**
- Customers – `/sales/customers`, `/sales/customers/new` (customers are entered on each invoice for now)
- Sales Orders – `/sales/orders`
- Delivery Challans – `/sales/delivery-challans`
- Payments Received – `/sales/payments-received`
- Credit Notes – `/sales/credit-notes`
- Payments Made – `/purchase/payments`
- Inventory Packages – `/inventory/packages` and `/inventory/packages/new` (sample customers and orders only)
- Price Lists – `/shoe-sales/price-lists` and `/shoe-sales/price-lists/new` (not used at the till)

**Partly built (some buttons show "To be implemented" or "will be implemented"):**
- Invoice detail – **Email** and **SMS** (WhatsApp and copy-link work).
- Bills – bulk **Email**, bulk **Download**, **Record Bulk Payment**, **Link to Purchase Order**, and bulk update.
- Vendor detail – **Invite to Portal** (message only).

**Not in the menu (open by address only):** `/CashBankLedger`, `/Income&Expenses`, `/sales/customers`, `/sales/orders`, `/sales/delivery-challans`, `/sales/payments-received`, `/sales/credit-notes`, `/inventory/packages`, `/shoe-sales/price-lists`.

---

## 17. Glossary

| Term | Meaning |
| :--- | :--- |
| **Daybook** | The store's daily ledger of cash, card/bank, UPI and Razorpay. |
| **Closing / Save & Finish Day** | The end-of-day cash count and submission. |
| **Late closure** | A closing for a past day, approved by an Administrator. |
| **Daybook Guard** | The check that blocks store pages until yesterday is closed. |
| **Item group** | The parent product that holds size/colour variants. |
| **Item / SKU** | One sellable variant, with its own barcode and stock. |
| **Reorder point** | The stock level at which a reorder alert appears. |
| **Transfer order** | Stock moved from one warehouse or store to another. |
| **Store order** | A stock request from a store to the main warehouse. |
| **Adjustment** | A correction to stock after a count, damage or loss. |
| **PO (Purchase Order)** | An order sent to a vendor. |
| **GRN / Purchase Receive** | A record of goods received from a vendor. |
| **Bill** | A vendor's invoice to the store. |
| **Vendor credit** | A credit note from a vendor for returned or overcharged goods. |
| **Returnable** | An item that can be returned on a sales invoice. |
| **ITC** | Input tax credit: tax on a purchase that can be claimed back. |
| **UTR** | Unique transaction reference for a bank or UPI payment. |
| **TDS / TCS** | Tax deducted at source / tax collected at source. |
| **Loc Code** | The store's numeric location code (for example 702). |
