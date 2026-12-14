# Rootfin User Manual

**For:** Store teams, warehouse staff, managers, finance staff, and administrators  
**Purpose:** A practical guide to the screens and workflows available in Rootfin  
**Last reviewed:** 19 November 2026

> Rootfin menus and permissions depend on your account, store, and configuration. If a menu or button described here is not visible, ask your Rootfin administrator rather than using another person's account. Screen names can change as the application is updated.

## Contents

1. [Start here](#1-start-here)
2. [Navigation and account access](#2-navigation-and-account-access)
3. [Daily work and the Day Book](#3-daily-work-and-the-day-book)
4. [Financial Summary and finance reports](#4-financial-summary-and-finance-reports)
5. [Rental reports](#5-rental-reports)
6. [Retail sales](#6-retail-sales)
7. [Inventory](#7-inventory)
8. [Purchasing](#8-purchasing)
9. [Income and expenses](#9-income-and-expenses)
10. [Other reports](#10-other-reports)
11. [Daybook closure for managers](#11-daybook-closure-for-managers)
12. [Administration](#12-administration)
13. [Troubleshooting and good practices](#13-troubleshooting-and-good-practices)
14. [Quick reference](#14-quick-reference)

---

## 1. Start here

Rootfin is a browser-based retail and finance system. Depending on your access, you may use it to:

- Review store income, payments, and daybook activity.
- Create retail sales invoices and process invoice returns.
- View products and stock; request or transfer stock.
- Record purchase orders, receipts, supplier bills, and vendor credits.
- Review rental bookings, rent-outs, returns, and security transactions.
- Review reports or perform store, user, and closure administration.

The application may connect to related rental or accounting services. A report showing information from another service does not necessarily mean that the corresponding record can be created or changed from Rootfin.

### Before your first shift

Ask your supervisor or administrator for:

- Your own Rootfin email and password.
- Your assigned store or warehouse and the correct location.
- The tasks your role is expected to perform.
- The person to contact for closure approval, stock corrections, returns, or access problems.

Use the store and customer information shown in Rootfin. Do not invent invoice numbers, stock quantities, payment details, or closure values to get past a validation message.

## 2. Navigation and account access

### Sign in and sign out

1. Open the Rootfin web application supplied by your organization.
2. On the **Welcome Back** screen, enter your registered **Email** and **Password**, then select **Login**.
3. When finished, open your profile at the bottom of the navigation panel and select **Logout**.

There is no self-service password link on the sign-in screen. Contact an administrator if you cannot sign in.

### Open the navigation

The dark navigation panel is normally tucked away at the left edge. Hover over or tap the left edge to open it. On a phone or tablet, use the menu control if shown. Select a section name to expand it, then choose the page.

The profile area shows the signed-in account. If your account has a location selector, changing the location reloads Rootfin in that store context. Check the selected location before creating an invoice, transfer, or other store-specific record.

### Why your screen may differ

Rootfin applies access by account role and, for some sales and inventory features, by account configuration. Administrators, finance users, warehouse users, cluster managers, and store users can see different menus. A missing menu may mean that:

- Your role does not include that task.
- Your account has not been enabled for that feature.
- You are viewing a different store context.

Ask an administrator to confirm access; do not rely on a role name alone to infer permission.

## 3. Daily work and the Day Book

### Day Book (`Day Book`)

Choose **Day Book** from the navigation. This page is a report of activity, not a general-purpose “Add transaction” form. It shows the date displayed on the page for the current store context and can include booking, rent-out, return, cancellation, income, expense, and transfer activity, depending on the data available.

1. Check the displayed **Date** and store context. This page does not provide a date-range picker; use **Financial Summary** or the relevant date-based report to review another period.
2. Choose any available **Category** and **Sub Category** filters. Multiple values can be selected; leave the filters at **All** to see everything.
3. Review invoice/reference, customer, transaction, remarks, and payment columns. Rent-out activity may display as more than one line (for example, security and balance payable).
4. Use the on-screen **Edit** action only when it is offered for that row and you are authorized to correct the record. Check all changed amounts and payment channels before selecting **Save**.
5. Use **Download Report** or **Export CSV** when you need an offline copy. Confirm the displayed date and report filters before sharing the file.

Do not treat this report as proof that a payment settled with the bank or payment provider; verify settlements against the relevant external statement or terminal.

### Recording an operational expense

The expense-entry form is available only to accounts with the required permission. When available:

1. Open **Record Expense** or the expense-entry option supplied by your administrator.
2. Choose the correct expense type/category, store, date, and payment method.
3. Enter the amount, bank account if relevant, and a clear business reason in the remarks.
4. Attach the supporting receipt or document when requested.
5. Review the details, save, and confirm the record appears in the expense list.

The **Expenses** page is a listing and review screen; its **New Expense** action may open a direct-expense form. Use the category and payment choices actually displayed in your account.

## 4. Financial Summary and finance reports

### Financial Summary (`Financial Summary`)

This is the date-based view of daybook and payment activity.

1. Set **From Date** and **To Date**.
2. Optionally select one or more **Category** and **Sub Category** values.
3. Choose **Store / Department**. Depending on your access, the choices may include your current store, selected stores, all-store totals, or departments.
4. Review the rows and totals, including **Cash**, **Razorpay**, **Card/Bank**, and **UPI** where present.
5. Use the available CSV/download control to export the displayed report.

Some rows are editable for authorized users. Edit only when a correction is supported by source documents; save the row and verify the updated values. Store-wide or multi-store choices may not be available to every user.

### Dashboard

The **Dashboard** is intended for administrator and finance-level overview. It can include date and store filters, income/expense/payment summaries, closure status, and operational indicators. Select the dates and store before interpreting a total. A dashboard number is a summary; use the corresponding report or transaction record to investigate it.

## 5. Rental reports

The **Reports** section includes:

- **Booking Report** — set a date range and select **Fetch Data**; use **Export CSV** or **Print PDF** if available.
- **Rent Out Report** — set a date range and select **Fetch Data**. The report shows rent-out date, invoice, customer, quantity, bill value, and payment breakdown; it provides CSV export and PDF printing.
- **Security Report** — review security-related activity for the available store/period.

These pages are reporting screens. The current Rootfin booking page does not provide the booking-creation workflow described in some older instructions. If you need to create, amend, cancel, or hand over a rental booking, use the booking workflow designated by your organization and confirm where the resulting transaction should be recorded. Do not create a duplicate record in Rootfin just because a report is missing an entry.

For a rental return, refund, delay, damage, or compensation, follow your store's approved process and retain the supporting receipt/record. Ask the finance lead how the event should appear in Rootfin if you are unsure; security and refund entries affect reconciliation.

## 6. Retail sales

### Create a sales invoice

Open **Sales → Invoices** and choose the new-invoice action, or use the shortcut **C**, then **R** (within one second) when you are not typing in a field. The shortcut is not available to cluster-manager or financial-head accounts.

1. Confirm the **Branch** and **Warehouse** are correct for the sale.
2. Enter the customer name and, when available, phone number. Select the required **Salesperson**, **Category**, and **Sub Category**.
3. Add at least one item. Search by name/SKU or scan a barcode in the item field. Confirm the selected product/size and available stock.
4. Enter the quantity and verify the rate, tax, line amount, discount, and invoice total.
5. Select a payment method. If the customer paid using multiple methods, use the split-payment option and enter each amount in its matching field. Check that the payment amounts agree with the amount collected.
6. Review the invoice, then use the available save action. Rootfin requires a customer name, invoice number, salesperson, subcategory, at least one valid item, and payment selection (unless split payment is enabled).
7. Confirm the invoice appears in the invoice list. If the screen offers printing or sharing, verify the saved invoice details before sending it.

If the invoice total or stock is wrong, stop and ask an authorized user to correct the item, price, or stock setup. Do not use a false discount or quantity to force the invoice through.

### Review or return an invoice

- **Invoices** lists saved sales invoices. Open a row to review its details.
- **Invoice Return** is the sales return entry point shown in the Sales navigation. Select the source invoice and follow the fields offered by the return screen. Verify returned products, quantities, condition, and refund/credit details before saving.

Do not issue a refund outside the approved payment and return policy. Keep the original invoice/reference available.

## 7. Inventory

### Items and item groups

- **Items** are the sellable product records/variants used for selection on invoices and transfers. Check the item name, SKU/barcode, variant details, and stock before use.
- **Item Groups** organize related products and are available only to accounts with the required access.
- **Inventory Adjustments** are for authorized stock corrections. Record the actual count and a truthful reason; adjustments can affect stock reports.
- **Reorder Alerts** highlights items requiring attention when available to your role.

Do not adjust stock to match an expected value without a physical count or approved source record.

### Request stock with a Store Order

Store staff can use **Inventory → Store Orders** to request stock from the main warehouse.

1. Choose **New Store Order**.
2. Confirm the store warehouse and destination shown on the form. The store warehouse may be read-only and the destination is normally the main warehouse.
3. Add each requested item and quantity. Current stock is shown for reference; enter the quantity needed, not the current stock.
4. Add a reason if useful and choose **Submit Order**.
5. Track the order status from the Store Orders list. A warehouse/admin user reviews a pending request and may accept it to create a transfer order or reject it.

Submitting a Store Order is a request; it does not itself mean the goods have been dispatched or received.

### Transfer stock between locations

Use **Inventory → Transfer Orders** when you are authorized to move stock between warehouses/stores.

1. Choose **New Transfer Order**. Enter the order reference, date, reason, source, and destination. Store users may have a fixed source; administrators may be able to choose it.
2. Add items by searching or scanning the item field. Check **Source Stock** and **Destination Stock**, then enter a quantity no greater than the available source stock.
3. Choose **Save as Draft** to save without dispatching, or **Initiate Transfer** to put the order in transit. An administrator may also see **Complete Transfer**.
4. Track the transfer status. The destination user should open an in-transit transfer and use the provided scan/receive workflow to verify the delivered items.
5. Report shortages, overages, or damage before confirming receipt.

An in-transit transfer is not the same as a completed receipt. Do not mark goods received before checking them.

## 8. Purchasing

The **Purchase** menu is generally shown to administrator and warehouse accounts. The available pages include **Purchase Orders**, **Purchase Receives**, **Bills**, **Purchase Return** (vendor credits), and **Vendors**.

### Typical purchase sequence

1. **Vendor:** Check that the correct vendor exists in **Vendors**. Ask an authorized user to add or correct vendor details if needed.
2. **Purchase Order:** Create an order with the vendor, order date, items, quantities, rates, and applicable tax/discount details. Save it as **Draft** if it is not ready to send; use the available sent/order action when approved.
3. **Purchase Receive:** When goods arrive, select the related purchase order and vendor, enter the received date and quantities actually received, and save the receive record. Investigate differences rather than recording ordered quantities as received automatically.
4. **Bill:** Record the supplier bill against the correct vendor/order/receive and verify the supplier's invoice number, amounts, and tax.
5. **Payment:** Use the purchase payment screen to record payments according to your organization's process.
6. **Purchase Return / Vendor Credit:** Use this for an authorized supplier return or credit. Link it to the correct vendor and source documents.

The exact buttons and status options can depend on the document and permissions. Review the saved document/status before leaving the page.

## 9. Income and expenses

- **Income** and **Expenses** are navigation pages for reviewing records.
- **Record Expense** and direct/indirect expense entry are permission-controlled. Select the actual expense category and payment method offered by the form; enter complete remarks and attach evidence when required.
- Expense listings can be searched and filtered by date, store, expense type, and payment type. Use the page's **Fetch Data**, refresh, or CSV controls to update or export the view.
- **Income & Expense** under Reports is a report, not a substitute for saving an income/expense transaction through the approved entry screen.

If you cannot see a new-entry control, ask the administrator who records that transaction for your store.

## 10. Other reports

Find these under **Reports** when your account has access:

| Report | What it is useful for |
| --- | --- |
| Booking Report | Rental bookings within a selected date range. |
| Rent Out Report | Rental handovers and their payment breakdown within a date range. |
| Security Report | Security-related rental activity. |
| Revenue Report | Revenue view by store/period as supported by the report. |
| Sales by Invoice | Invoice-level sales detail. |
| Sales Report | Sales summary for the selected criteria. |
| Sales by Group | Sales grouped by product family. |
| Inventory Report | Inventory data for the selected criteria. |
| Income & Expense | Income/expense reporting. |

Set the date and store filters before comparing results. Use the export/print controls shown on that report; not every report has identical controls. Exports may contain customer, employee, or financial information, so share them only with authorized recipients.

## 11. Daybook closure for managers

Daily closure screens are controlled workflows, not a general staff “close the day” button.

### If you are responsible for entering a close

An authorized manager/finance user can open **Admin Close**. Select the location and cash date, then enter the displayed **Cash (Calculated Closing)**, **Closing Cash (Physical Count)**, and **Bank** values. Compare against source records and the actual count, then select **Save Close** or **Update Close**. Do not guess missing values or use a manager's account to submit a close.

### Review a late closure

An authorized reviewer can open **Late Closures**. Compare system cash, physically counted cash, and bank information for the correct store/date. Select **Approve Closure** only after review according to company policy.

**Close Report** provides closure history for users who can access it. If a figure is incorrect, follow the correction/approval procedure rather than creating a duplicate close.

### Access blocked by a prior-day closure

Some operational screens check the previous day's closure. If Rootfin displays **Access Blocked** or says a prior-day closure is missing or pending approval:

1. Note the store and date in the message.
2. Tell the manager/finance administrator responsible for the closure.
3. If the close was already submitted, ask the authorized reviewer to check **Late Closures**.
4. Retry after the responsible person confirms the issue is resolved.

Do not try to bypass the restriction by changing the store, date, or another user's account.

## 12. Administration

These functions require administrator access:

- **Add New Store:** register a store/warehouse using the approved location details and code.
- **Add New User:** create a user with the correct email, role, and store assignment.
- **Existing Users:** review or update user records and access.
- **Reset Password:** reset a staff password when requested through the organization's identity-verification process.
- **Manage Stores:** review store records.

Grant only the access needed for a person's job. Confirm the assigned store and role before giving the user their login details. Never share passwords in chat or in this manual.

## 13. Troubleshooting and good practices

| Issue | What to do |
| --- | --- |
| Cannot sign in | Check the email and password, then contact an administrator for a reset. |
| A menu or button is missing | Confirm your account, store context, and feature access with an administrator. |
| Access Blocked / prior-day close warning | Contact the manager/finance reviewer responsible for that store's closure; do not bypass it. |
| Barcode does not find an item | Search by item name or SKU. If still missing, ask inventory staff to check the item/barcode record. |
| Item shows too little stock | Check the correct warehouse and variant. Ask an authorized stock user to verify the physical count and stock history. |
| Transfer cannot be initiated | Confirm source and destination differ, required fields are filled, item quantities are valid, and source stock is sufficient. |
| Report is empty or totals look wrong | Check the date range, store, and category filters; fetch/refresh again. If still wrong, provide the report name, store, dates, and reference to finance/support. |
| Payment succeeded outside Rootfin but is missing | Keep the payment reference and verify settlement with the payment provider/bank. Ask finance how to reconcile it; do not enter a duplicate or guessed payment. |
| Saved record is wrong | Stop further processing and contact an authorized user. Use Edit only when the screen allows it and your correction is supported by source evidence. |

### Good daily habits

- Confirm store, date, customer/vendor, and source document before saving.
- Check item variants and quantities, and match payment amounts to what was actually received or paid.
- Save supporting receipts and references according to company policy.
- Refresh a report after changing its filters and check that the displayed period is correct.
- Log out on shared devices and never leave a customer or financial record open unattended.
- Report unexpected errors with the page name and document/reference number; do not repeatedly submit a form if it appears stuck.

## 14. Quick reference

| Task | Navigation |
| --- | --- |
| Daybook activity | **Day Book** |
| Date/store financial review | **Financial Summary** |
| Create a sales invoice | **Sales → Invoices → New** or press **C**, then **R** |
| Review or return a sale | **Sales → Invoices** or **Sales → Invoice Return** |
| Request store stock | **Inventory → Store Orders** |
| Move stock | **Inventory → Transfer Orders** |
| Purchase from a vendor | **Purchase → Purchase Orders / Purchase Receives / Bills** |
| Review expenses | **Expenses** |
| Enter an authorized expense | **Record Expense** |
| Review rental activity | **Reports → Booking Report / Rent Out Report / Security Report** |
| Review or approve a closure | **Close Report / Late Closures / Admin Close** (authorized accounts only) |

---

If this manual conflicts with instructions from your organization's finance, inventory, or operations lead, stop and confirm the approved procedure before posting or approving a transaction.
