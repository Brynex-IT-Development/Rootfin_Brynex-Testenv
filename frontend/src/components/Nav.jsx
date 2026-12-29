import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import {
    Archive,
    ArrowLeftRight,
    BookOpen,
    Box,
    Boxes,
    Building2,
    CalendarClock,
    ChartColumn,
    ChevronRight,
    ClipboardList,
    FileText,
    FolderClosed,
    Gauge,
    HandCoins,
    Handshake,
    House,
    IndianRupee,
    KeyRound,
    Landmark,
    Layers,
    LayoutDashboard,
    List,
    LockKeyhole,
    LogOut,
    NotebookTabs,
    PackageCheck,
    Receipt,
    ReceiptText,
    Repeat,
    RotateCcw,
    Scale,
    ShieldCheck,
    ShoppingBasket,
    ShoppingCart,
    SlidersHorizontal,
    Store,
    TrendingUp,
    TriangleAlert,
    Truck,
    Undo2,
    UserCog,
    UserPlus,
    Users,
    Wallet,
} from "lucide-react";
import salesInventoryAccessConfig from "../config/salesInventoryAccess.json";
import baseUrl from "../api/api.js";

const API_URL = baseUrl?.baseUrl?.replace(/\/$/, "") || "http://localhost:7000";

const fallbackLocations = [
    { "locName": "Warehouse", "locCode": "858" },
    { "locName": "G-Edappally", "locCode": "702" },
    { "locName": "HEAD OFFICE01", "locCode": "759" },
    { "locName": "SG-Trivandrum", "locCode": "700" },
    { "locName": "Z-Edapally", "locCode": "144" },
    { "locName": "Z-Edappal", "locCode": "100" },
    { "locName": "Z-Perinthalmanna", "locCode": "133" },
    { "locName": "Z-Kottakkal", "locCode": "122" },
    { "locName": "G-Kottayam", "locCode": "701" },
    { "locName": "G-Perumbavoor", "locCode": "703" },
    { "locName": "G-Thrissur", "locCode": "704" },
    { "locName": "G-Chavakkad", "locCode": "706" },
    { "locName": "G-Calicut", "locCode": "712" },
    { "locName": "G-Vadakara", "locCode": "708" },
    { "locName": "G-Edappal", "locCode": "707" },
    { "locName": "G-Perinthalmanna", "locCode": "709" },
    { "locName": "G-Kottakkal", "locCode": "711" },
    { "locName": "G-Manjeri", "locCode": "710" },
    { "locName": "G-Palakkad", "locCode": "705" },
    { "locName": "G-Kalpetta", "locCode": "717" },
    { "locName": "G-Kannur", "locCode": "716" },
    { "locName": "G-Mg Road", "locCode": "718" },
    { "locName": "Production", "locCode": "101" },
    { "locName": "Office", "locCode": "102" },
    { "locName": "WAREHOUSE", "locCode": "103" },
    { "locName": "Dappr Squad", "locCode": "555" }
];

// ── Layout and timing ────────────────────────────────────────────────────────
const RAIL_WIDTH = 80;      // px, same as --sidebar-rail-width (index.css)
const PANEL_GAP = 10;       // px between the rail and a sub-menu / label
const ROW_HEIGHT = 38;      // px per sub-menu row (36px row + 2px gap)
const PANEL_CHROME = 64;    // px of sub-menu header, divider and padding
const CLOSE_DELAY = 160;    // ms before a sub-menu closes after the mouse leaves
const HOVER_CLICK_GRACE = 350; // ms: a click this soon after a hover-open is the same tap

// Easing for opening and moving (closing uses ease-in)
const EASE_OUT = "ease-[cubic-bezier(0.16,1,0.3,1)]";

// ── Colours: the app's sidebar palette ───────────────────────────────────────
const C = {
    rail: "bg-[#18181b]",
    surface: "bg-[#18181b]/95",          // sub-menu, labels, user menu
    border: "border-[#27272a]",
    avatarWell: "bg-[#27272a] hover:bg-[#3f3f46]",
    avatar: "bg-gradient-to-tr from-[#a855f7] to-[#ec4899]",
};

// ── Menu ─────────────────────────────────────────────────────────────────────
// A single link: { key, label, Icon, to, matches? }
// A group:       { key, label, Icon, links: [{ to, label, Icon }], prefixes }
const navLink = (key, label, Icon, to, matches = []) => ({ key, label, Icon, to, matches });
const navGroup = (key, label, Icon, links, prefixes = []) => ({ key, label, Icon, links, prefixes });

const SALES_LINKS = [
    { to: "/sales/invoices", label: "Invoices", Icon: FileText },
    { to: "/sales/returns", label: "Invoice Return", Icon: RotateCcw },
];

// Item Groups, Inventory Adjustments, Reorder Alerts and Inactive: admin and warehouse users only
const inventoryLinks = (isAdminOrWarehouse) => [
    { to: "/shoe-sales/items", label: "Items", Icon: List },
    ...(isAdminOrWarehouse ? [
        { to: "/shoe-sales/item-groups", label: "Item Groups", Icon: Layers },
        { to: "/inventory/adjustments", label: "Inventory Adjustments", Icon: SlidersHorizontal },
    ] : []),
    { to: "/inventory/transfer-orders", label: "Transfer Orders", Icon: ArrowLeftRight },
    { to: "/inventory/store-orders", label: "Store Orders", Icon: ShoppingBasket },
    ...(isAdminOrWarehouse ? [
        { to: "/inventory/reorder-alerts", label: "Reorder Alerts", Icon: TriangleAlert },
        { to: "/shoe-sales/inactive", label: "Inactive", Icon: Archive },
    ] : []),
];

const PURCHASE_LINKS = [
    { to: "/purchase/orders", label: "Purchase Orders", Icon: ClipboardList },
    { to: "/purchase/receives", label: "Purchase Receives", Icon: PackageCheck },
    { to: "/purchase/bills", label: "Bills", Icon: ReceiptText },
    { to: "/purchase/vendor-credits", label: "Purchase Return", Icon: Undo2 },
    { to: "/purchase/vendors", label: "Vendors", Icon: Building2 },
];

const LEDGER_LINKS = [
    { to: "/ledgers/rent", label: "Rent Ledgers", Icon: House },
    { to: "/ledgers/investor", label: "Investor Ledger", Icon: Landmark },
    { to: "/ledgers/vendor", label: "Vendor Ledgers", Icon: Handshake },
    { to: "/ledgers/subscription", label: "Subscription Ledgers", Icon: Repeat },
];

const MANAGE_USERS_LINKS = [
    { to: "/manage-users/add-store", label: "Add New Store", Icon: Store },
    { to: "/manage-users/add-user", label: "Add New User", Icon: UserPlus },
    { to: "/manage-users/existing-users", label: "Existing Users", Icon: UserCog },
    { to: "/manage-users/reset-password", label: "Reset Password", Icon: KeyRound },
];

// Sales Report and Inventory Report need Sales & Inventory access;
// Expense Cap Report is for the roles that set expense limits (and cluster managers)
const reportLinks = (withSalesInventory, withExpenseCap, withCloseReport) => [
    { to: "/securityReport", label: "Security Report", Icon: ShieldCheck },
    { to: "/Revenuereport", label: "Revenue Report", Icon: TrendingUp },
    ...(withSalesInventory ? [
        { to: "/reports/sales", label: "Sales Report", Icon: IndianRupee },
        { to: "/reports/inventory", label: "Inventory Report", Icon: Boxes },
    ] : []),
    { to: "/reports/income-expense", label: "Income & Expense", Icon: Scale },
    ...(withExpenseCap ? [{ to: "/reports/expense-cap", label: "Expense Cap Report", Icon: Gauge }] : []),
    ...(withCloseReport ? [{ to: "/CloseReport", label: "Close Report", Icon: FolderClosed }] : []),
];

// The menu each role sees, in order (same links and rules as before the redesign)
const buildMenu = (user, { isAdminOrSuperAdmin, isClusterManager, isFinancialHead, canSeeLedgers, hasSalesInventoryAccess }) => {
    const isAdminPower = user?.power === "admin";
    const isAdminOrWarehouse = isAdminPower || user?.power === "warehouse";
    const isAdminOrSuperRole = isAdminPower || user?.role === "superadmin";

    const dashboard = navLink("dashboard", "Dashboard", LayoutDashboard, "/");
    const financialSummary = navLink("financial-summary", "Financial Summary", FileText, "/datewisedaybook");
    const recordExpense = navLink("record-expense", "Record Expense", Wallet, "/record-expense",
        ["/record-expenses", "/record-expense/new", "/direct-expenses", "/indirect-expenses"]);
    const adminClose = navLink("admin-close", "Admin Close", LockKeyhole, "/AdminClose");
    const lateClosures = navLink("late-closures", "Late Closures", CalendarClock, "/PendingDaybookClosures");
    const income = navLink("income", "Income", HandCoins, "/income");
    const reports = (withSalesInventory, withExpenseCap, withCloseReport = false) =>
        navGroup("reports", "Reports", ChartColumn, reportLinks(withSalesInventory, withExpenseCap, withCloseReport), ["/reports/"]);
    const purchase = navGroup("purchase", "Purchase", Truck, PURCHASE_LINKS, ["/purchase/"]);
    const ledgers = navGroup("ledgers", "Ledgers", NotebookTabs, LEDGER_LINKS, ["/ledgers/"]);

    // Cluster manager: Financial Summary and Reports only
    if (isClusterManager) {
        return { rail: [financialSummary, reports(true, true)], account: [] };
    }

    if (isFinancialHead) {
        return {
            rail: [dashboard, financialSummary, recordExpense, reports(true, true, true), purchase, ledgers, income],
            account: [adminClose, lateClosures, navLink("expenses", "Branch Expenses", Receipt, "/expenses")],
        };
    }

    const seesAdminTools = isAdminPower || user?.locCode === "102";
    // Branch Expenses: on the rail for store logins, in the account box for admins
    const branchExpenses = navLink("expenses", "Branch Expenses", Receipt, "/expenses");
    const rail = [
        isAdminOrSuperAdmin && dashboard,
        navLink("daybook", "Day Book", BookOpen, "/daybook"),
        financialSummary,
        hasSalesInventoryAccess && navGroup("sales", "Sales", ShoppingCart, SALES_LINKS, ["/sales/"]),
        hasSalesInventoryAccess && navGroup("inventory", "Inventory", Box, inventoryLinks(isAdminOrWarehouse),
            ["/inventory/", "/shoe-sales/items", "/shoe-sales/item-groups", "/shoe-sales/inactive"]),
        isAdminOrWarehouse && purchase,
        canSeeLedgers && ledgers,
        reports(hasSalesInventoryAccess, isAdminOrSuperAdmin, seesAdminTools && isAdminPower),
        income,
        !isAdminOrSuperAdmin && branchExpenses,
        isAdminOrSuperAdmin && recordExpense,
    ].filter(Boolean);
    // These live in the account box (opened from the avatar) instead of the rail
    const account = [
        seesAdminTools && isAdminOrSuperRole && adminClose,
        seesAdminTools && isAdminOrSuperRole && lateClosures,
        isAdminOrSuperAdmin && branchExpenses,
        seesAdminTools && isAdminOrSuperRole && navGroup("manage-users", "Manage Users", Users, MANAGE_USERS_LINKS, ["/manage-users/"]),
    ].filter(Boolean);
    return { rail, account };
};

const isGroup = (item) => Array.isArray(item.links);
const isLinkActive = (item, path) => path === item.to || item.matches.includes(path);
const isGroupActive = (item, path) =>
    item.links.some((l) => l.to === path) || item.prefixes.some((p) => path.startsWith(p));
// A sub-menu link is the current page on its own path and on pages under it (…/new, …/:id)
const isRowCurrent = (to, path) => path === to || path.startsWith(`${to}/`);

// Rail button / link look
const railItemClass = ({ active, expanded }) =>
    [
        "sidebar-button relative grid! place-items-center w-[52px] h-[52px] rounded-[16px] border-0! outline-none! cursor-pointer select-none",
        "transition-[background-color,color,box-shadow,scale] duration-200 ease-out motion-reduce:transition-none active:scale-[.94]",
        "focus-visible:ring-2! focus-visible:ring-[#c084fc]/70!",
        active
            ? "bg-[#a855f7] text-white! shadow-[0_6px_22px_rgba(168,85,247,.45)]!"
            : expanded
                ? `bg-[#27272a] text-white! shadow-none!`
                : `bg-transparent text-zinc-400! shadow-none! hover:bg-[#27272a] hover:text-white!`,
    ].join(" ");

const Nav = () => {
    const location = useLocation();
    const activePath = location.pathname;
    const currentuser = JSON.parse(localStorage.getItem("rootfinuser")); // Convert back to an object

    // Check if user has access to Sales and Inventory sections
    // Admin users always have access, regular users need to be in the allowed list
    const userEmail = currentuser?.email?.toLowerCase() || "";
    const isAdmin = currentuser?.power === 'admin';
    const isSuperAdmin = (currentuser?.role || "").toLowerCase() === "superadmin";
    const isAdminOrSuperAdmin = isAdmin || isSuperAdmin;
    const isClusterManager = (currentuser?.role || "").toLowerCase() === "cluster_manager";
    const isFinancialHead = (currentuser?.role || "").toLowerCase() === "financial_head";
    // Ledgers are only for Admin, Super Admin and Financial Head (same rule as App.jsx)
    const canSeeLedgers = isAdminOrSuperAdmin || (currentuser?.role || "").toLowerCase() === "admin" || isFinancialHead;
    const isInAllowedList = salesInventoryAccessConfig.allowedEmails
        .map(email => email.toLowerCase())
        .includes(userEmail);
    // Logins made from Add New Store carry salesInventoryAccess; older ones are on the list
    const hasSalesInventoryAccess = isAdmin || isInAllowedList || currentuser?.salesInventoryAccess === true;

    const { rail: menu, account: accountMenu } = buildMenu(currentuser, {
        isAdminOrSuperAdmin,
        isClusterManager,
        isFinancialHead,
        canSeeLedgers,
        hasSalesInventoryAccess,
    });

    // ── User (name shown on the avatar) ──────────────────────────────────────
    const [allLocations, setAllLocations] = useState(fallbackLocations);
    const [currentUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("rootfinuser")) || {};
        } catch {
            return {};
        }
    });

    useEffect(() => {
        const fetchStores = async () => {
            try {
                const response = await fetch(`${API_URL}/api/stores`);
                if (response.ok) {
                    const data = await response.json();
                    if (data.stores && Array.isArray(data.stores)) {
                        const fallbackMap = new Map(fallbackLocations.map(f => [f.locCode, f.locName]));
                        const backendStores = data.stores.map(store => ({
                            locName: fallbackMap.get(store.locCode) || store.name,
                            locCode: store.locCode
                        }));
                        const mergedLocations = [...backendStores];
                        const backendCodes = new Set(backendStores.map(s => s.locCode));
                        fallbackLocations.forEach(fallback => {
                            if (!backendCodes.has(fallback.locCode)) {
                                mergedLocations.push(fallback);
                            }
                        });
                        setAllLocations(mergedLocations.sort((a, b) => a.locName.localeCompare(b.locName)));
                        return;
                    }
                }
            } catch (error) {
                console.error("Error fetching stores in Nav:", error);
            }
            setAllLocations([...fallbackLocations].sort((a, b) => a.locName.localeCompare(b.locName)));
        };
        fetchStores();
    }, []);

    const handleLogout = () => {
        try {
            localStorage.removeItem("rootfinuser");
            window.location.reload();
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    // Determine user display name for the profile tab
    // If user is admin / superadmin, always show 'Admin' (not store name or selected location)
    const getDisplayName = () => {
        if (currentUser?.power === "admin" || currentUser?.role === "admin" || currentUser?.role === "superadmin") {
            return "Admin";
        }
        if (isClusterManager) {
            return "Cluster Manager";
        }
        if (isFinancialHead) {
            return "Financial Head";
        }
        const candidateName = currentUser?.name || currentUser?.username;
        const isStoreName = allLocations.some(
            loc => loc.locName?.toLowerCase().trim() === candidateName?.toLowerCase().trim()
        );
        if (candidateName && !isStoreName) {
            return candidateName;
        }
        return "Staff User";
    };
    const displayName = getDisplayName();
    const displayEmail = currentUser?.email || "admin@gmail.com";
    const userInitial = displayName?.charAt(0)?.toUpperCase() || "U";
    const userRoleLabel = currentUser?.power === 'admin'
        ? 'Administrator'
        : (currentUser?.role ? currentUser.role.replace('_', ' ') : 'Staff User');

    // ── Rail shown / hidden ──────────────────────────────────────────────────
    // Shown by default; the "toggle-sidebar" event (menu buttons in page
    // headers) hides and shows it. Pages follow it through the body classes and
    // the "sidebar-changed" event (useSidebar).
    const [railOpen, setRailOpen] = useState(true);
    const hideOnRoute = activePath === "/login";
    const showRail = railOpen && !hideOnRoute;

    useLayoutEffect(() => {
        document.body.classList.toggle("sidebar-open", showRail);
        document.body.classList.toggle("sidebar-closed", !showRail);
        window.dispatchEvent(new CustomEvent("sidebar-changed", { detail: { isOpen: showRail } }));
    }, [showRail]);

    useEffect(() => () => {
        document.body.classList.remove("sidebar-open");
        document.body.classList.add("sidebar-closed");
    }, []);

    useEffect(() => {
        const handleToggleSidebar = () => setRailOpen(prev => !prev);
        document.addEventListener("toggle-sidebar", handleToggleSidebar);
        return () => document.removeEventListener("toggle-sidebar", handleToggleSidebar);
    }, []);

    // ── Sub-menu panel ───────────────────────────────────────────────────────
    // Stays mounted after closing so it can animate out. `follow`: glide `top`
    // to the new icon (only when switching groups while open). `openId` re-keys
    // the rows on every open / switch so their cascade replays.
    const panelId = useId();
    const [panel, setPanel] = useState({ key: null, top: 0, open: false, follow: false, openId: 0 });
    const railRef = useRef(null);
    const panelRef = useRef(null);
    const itemRefs = useRef({});
    const closeTimer = useRef(null);
    const hoverOpenedAt = useRef(0);
    const pendingFocus = useRef(null); // "first" | "last": row to focus once the panel opens

    const [tooltip, setTooltip] = useState(null); // { id, label, sub, top }
    const [userMenu, setUserMenu] = useState(null); // { bottom } while open
    const userButtonRef = useRef(null);
    const userMenuRef = useRef(null);

    const cancelClose = () => {
        clearTimeout(closeTimer.current);
        closeTimer.current = null;
    };

    const closePanel = useCallback(() => {
        clearTimeout(closeTimer.current);
        closeTimer.current = null;
        setPanel(p => (p.open ? { ...p, open: false, follow: false } : p));
    }, []);

    const scheduleClose = () => {
        cancelClose();
        closeTimer.current = setTimeout(closePanel, CLOSE_DELAY);
    };

    const getRows = () => Array.from(panelRef.current?.querySelectorAll("[data-panel-row]") || []);
    const focusRow = useCallback((which) => {
        const rows = Array.from(panelRef.current?.querySelectorAll("[data-panel-row]") || []);
        (which === "last" ? rows[rows.length - 1] : rows[0])?.focus();
    }, []);

    // Opens `group`'s panel next to its icon (focus: "first" | "last" row, for keyboard)
    const openPanel = (group, focus = null) => {
        cancelClose();
        setTooltip(null);
        setUserMenu(null);
        if (panel.open && panel.key === group.key) {
            if (focus) focusRow(focus);
            return;
        }
        const el = itemRefs.current[group.key];
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const maxTop = window.innerHeight - (PANEL_CHROME + group.links.length * ROW_HEIGHT) - 12;
        const top = Math.max(12, Math.min(rect.top - 6, maxTop));
        pendingFocus.current = focus;
        setPanel(p => ({
            key: group.key,
            top,
            open: true,
            follow: p.open && p.key !== group.key,
            openId: p.openId + 1,
        }));
    };

    useEffect(() => {
        if (!panel.open || !pendingFocus.current) return;
        const which = pendingFocus.current;
        pendingFocus.current = null;
        focusRow(which);
    }, [panel, focusRow]);

    // Labels for single links and the avatar (showing one closes any sub-menu)
    const showTooltip = (el, label, sub = "") => {
        const rect = el.getBoundingClientRect();
        closePanel();
        setTooltip({ id: label, label, sub, top: rect.top + rect.height / 2 });
    };
    const hideTooltip = () => setTooltip(null);

    // Close everything on a route change, and when the rail is hidden
    useEffect(() => {
        closePanel();
        setTooltip(null);
        setUserMenu(null);
    }, [activePath, showRail, closePanel]);

    // Escape, a press outside the rail and its menus, or a resize closes them
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== "Escape") return;
            if (panel.open) {
                const key = panel.key;
                closePanel();
                itemRefs.current[key]?.focus();
            }
            if (userMenu) {
                setUserMenu(null);
                userButtonRef.current?.focus();
            }
        };
        const onPointerDown = (e) => {
            const t = e.target;
            if (railRef.current?.contains(t) || panelRef.current?.contains(t) || userMenuRef.current?.contains(t)) return;
            closePanel();
            setUserMenu(null);
        };
        const onResize = () => {
            closePanel();
            setTooltip(null);
            setUserMenu(null);
        };
        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("resize", onResize);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("resize", onResize);
        };
    }, [panel.open, panel.key, userMenu, closePanel]);

    useEffect(() => () => clearTimeout(closeTimer.current), []);

    // Group icon handlers
    const groupHandlers = (group) => ({
        onMouseEnter: () => {
            const wasOpenHere = panel.open && panel.key === group.key;
            openPanel(group);
            if (!wasOpenHere) hoverOpenedAt.current = Date.now();
        },
        onMouseLeave: scheduleClose,
        onClick: (e) => {
            // Enter / Space: open and go into the menu
            if (e.detail === 0) {
                openPanel(group, "first");
                return;
            }
            if (panel.open && panel.key === group.key) {
                // A tap fires mouseenter (which opened it) and then click: keep it open
                if (Date.now() - hoverOpenedAt.current < HOVER_CLICK_GRACE) return;
                closePanel();
            } else {
                openPanel(group);
                hoverOpenedAt.current = 0;
            }
        },
        onKeyDown: (e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                openPanel(group, "first");
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                openPanel(group, "last");
            }
        },
    });

    const onPanelKeyDown = (e) => {
        const rows = getRows();
        if (rows.length === 0) return;
        const i = rows.indexOf(document.activeElement);
        let next = null;
        if (e.key === "ArrowDown") next = i < 0 ? 0 : (i + 1) % rows.length;
        else if (e.key === "ArrowUp") next = i < 0 ? rows.length - 1 : (i - 1 + rows.length) % rows.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = rows.length - 1;
        else if (e.key === "ArrowLeft") {
            e.preventDefault();
            const key = panel.key;
            closePanel();
            itemRefs.current[key]?.focus();
            return;
        }
        if (next !== null) {
            e.preventDefault();
            rows[next].focus();
        }
    };

    const onPanelBlur = (e) => {
        if (!panelRef.current?.contains(e.relatedTarget)) closePanel();
    };

    const toggleUserMenu = () => {
        hideTooltip();
        closePanel();
        if (userMenu) {
            setUserMenu(null);
            return;
        }
        const rect = userButtonRef.current?.getBoundingClientRect();
        setUserMenu({ bottom: rect ? window.innerHeight - rect.bottom : 16 });
    };

    const panelGroup = panel.key ? menu.find(m => m.key === panel.key && isGroup(m)) : null;
    const floatLeft = RAIL_WIDTH + PANEL_GAP;

    if (hideOnRoute) return null;

    return (
        <>
            {/* While the rail is hidden: hover or tap the left edge to bring it back */}
            {!showRail && (
                <div
                    onMouseEnter={() => setRailOpen(true)}
                    onClick={() => setRailOpen(true)}
                    className="fixed top-0 left-0 w-8 md:w-6 h-full z-40 cursor-pointer no-print print:hidden"
                    title="Tap or Hover to view menu"
                    aria-hidden="true"
                />
            )}

            {/* ── Rail ── */}
            <aside
                ref={railRef}
                aria-label="Main navigation"
                inert={!showRail}
                className={`no-print print:hidden fixed inset-y-0 left-0 z-40 w-[80px] flex flex-col items-center ${C.rail} transition-[translate] duration-300 ${EASE_OUT} motion-reduce:transition-none ${showRail ? "translate-x-0" : "-translate-x-full"}`}
            >
                {/* Logo */}
                <div className="shrink-0 pt-[20px] pb-[22px]">
                    <Link
                        to="/"
                        aria-label="RootFin home"
                        className="grid place-items-center w-[44px] h-[44px] rounded-full bg-[#a855f7] text-white text-[19px] font-extrabold leading-none shadow-[0_0_26px_rgba(168,85,247,.5)] outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70"
                    >
                        R
                    </Link>
                </div>

                {/* Menu (scrolls on short screens; scrollbar hidden) */}
                <nav
                    className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_bottom,transparent,#000_10px,#000_calc(100%-14px),transparent)]"
                    onScroll={() => {
                        closePanel();
                        hideTooltip();
                    }}
                >
                    <ul className="flex flex-col items-center gap-[6px] py-[10px]">
                        {menu.map((item) => {
                            const { Icon } = item;
                            if (isGroup(item)) {
                                const active = isGroupActive(item, activePath);
                                const expanded = panel.open && panel.key === item.key;
                                return (
                                    <li key={item.key}>
                                        <button
                                            type="button"
                                            ref={(el) => { itemRefs.current[item.key] = el; }}
                                            aria-label={item.label}
                                            aria-haspopup="menu"
                                            aria-expanded={expanded}
                                            aria-controls={panelId}
                                            className={railItemClass({ active, expanded })}
                                            {...groupHandlers(item)}
                                        >
                                            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                                        </button>
                                    </li>
                                );
                            }
                            const active = isLinkActive(item, activePath);
                            return (
                                <li key={item.key}>
                                    <Link
                                        to={item.to}
                                        ref={(el) => { itemRefs.current[item.key] = el; }}
                                        aria-label={item.label}
                                        aria-current={active ? "page" : undefined}
                                        className={railItemClass({ active, expanded: false })}
                                        onMouseEnter={(e) => showTooltip(e.currentTarget, item.label)}
                                        onMouseLeave={hideTooltip}
                                        onFocus={(e) => showTooltip(e.currentTarget, item.label)}
                                        onBlur={hideTooltip}
                                    >
                                        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* User (pinned at the bottom): hover for name and email, click for the account menu */}
                <div className="shrink-0 pt-[12px] pb-[16px]">
                    <button
                        type="button"
                        ref={userButtonRef}
                        aria-label={`${displayName}, account menu`}
                        aria-haspopup="menu"
                        aria-expanded={!!userMenu}
                        onClick={toggleUserMenu}
                        onMouseEnter={(e) => { if (!userMenu) showTooltip(e.currentTarget, displayName, displayEmail); }}
                        onMouseLeave={hideTooltip}
                        onFocus={(e) => { if (!userMenu) showTooltip(e.currentTarget, displayName, displayEmail); }}
                        onBlur={hideTooltip}
                        className={`sidebar-button grid! place-items-center w-[52px] h-[52px] rounded-full border-0! outline-none! shadow-none! cursor-pointer ${C.avatarWell} transition-[background-color,scale] duration-200 ease-out motion-reduce:transition-none active:scale-[.94] focus-visible:ring-2! focus-visible:ring-[#c084fc]/70!`}
                    >
                        <span className={`grid place-items-center w-[36px] h-[36px] rounded-full ${C.avatar} text-white text-[14px] font-bold`}>
                            {userInitial}
                        </span>
                    </button>
                </div>
            </aside>

            {/* ── Label for a single link / the avatar ── */}
            {tooltip && createPortal(
                <div
                    role="tooltip"
                    className="no-print print:hidden fixed z-[46] -translate-y-1/2 pointer-events-none"
                    style={{ top: tooltip.top, left: floatLeft }}
                >
                    <div
                        key={tooltip.id}
                        className={`motion-safe:animate-[rail-tooltip-in_160ms_cubic-bezier(0.16,1,0.3,1)_both] rounded-[12px] border ${C.border} ${C.surface} backdrop-blur-xl px-[12px] py-[8px] shadow-[0_12px_32px_rgba(0,0,0,.45)] whitespace-nowrap`}
                    >
                        <div className="text-[12px] font-medium text-white">{tooltip.label}</div>
                        {tooltip.sub && <div className="mt-[2px] text-[11px] text-zinc-400">{tooltip.sub}</div>}
                    </div>
                </div>,
                document.body
            )}

            {/* ── Sub-menu panel (portal, so the scrolling rail can't clip it) ── */}
            {createPortal(
                <div
                    ref={panelRef}
                    id={panelId}
                    role="menu"
                    aria-label={panelGroup?.label}
                    inert={!panel.open}
                    onMouseEnter={cancelClose}
                    onMouseLeave={scheduleClose}
                    onKeyDown={onPanelKeyDown}
                    onBlur={onPanelBlur}
                    style={{ top: panel.top, left: floatLeft }}
                    className={[
                        "no-print print:hidden fixed z-[45] w-[248px] rounded-[18px] p-[6px] border backdrop-blur-xl origin-top-left",
                        C.border,
                        C.surface,
                        "shadow-[0_24px_60px_-12px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.05)]",
                        panel.follow ? "transition-[opacity,translate,scale,top]" : "transition-[opacity,translate,scale]",
                        "motion-reduce:transition-none",
                        panel.open
                            ? `opacity-100 translate-x-0 scale-100 duration-200 ${EASE_OUT}`
                            : "opacity-0 -translate-x-[8px] scale-[.97] duration-150 ease-in pointer-events-none",
                    ].join(" ")}
                >
                    {panelGroup && (
                        <>
                            {/* Header */}
                            <div className="flex items-center gap-[10px] h-[44px] px-[8px]">
                                <span className="grid place-items-center w-[28px] h-[28px] shrink-0 rounded-[8px] bg-[#a855f7]/15">
                                    <panelGroup.Icon size={15} className="text-[#c084fc]" aria-hidden="true" />
                                </span>
                                <span className="flex-1 min-w-0 truncate text-[13px] font-semibold text-white">{panelGroup.label}</span>
                                <span className="text-[11px] tabular-nums text-zinc-500">{panelGroup.links.length}</span>
                            </div>
                            <div className="h-px mx-[4px] mb-[6px] bg-gradient-to-r from-white/8 to-transparent" aria-hidden="true" />

                            {/* Rows */}
                            <div className="flex flex-col gap-[2px]">
                                {panelGroup.links.map(({ to, label, Icon: RowIcon }, index) => {
                                    const current = isRowCurrent(to, activePath);
                                    return (
                                        <Link
                                            key={`${panel.openId}-${to}`}
                                            to={to}
                                            data-panel-row=""
                                            role="menuitem"
                                            aria-current={current ? "page" : undefined}
                                            style={{ animationDelay: `${Math.min(index, 8) * 18}ms` }}
                                            className={[
                                                "group/row flex items-center gap-[12px] h-[36px] px-[10px] rounded-[10px] text-[13px] outline-none",
                                                "motion-safe:animate-[rail-row-in_280ms_cubic-bezier(0.16,1,0.3,1)_both]",
                                                "transition-colors duration-150 motion-reduce:transition-none",
                                                current
                                                    ? "bg-[#a855f7] text-white font-medium"
                                                    : `text-zinc-400 hover:bg-[#27272a] hover:text-white focus-visible:bg-[#27272a] focus-visible:text-white`,
                                            ].join(" ")}
                                        >
                                            <RowIcon
                                                size={16}
                                                aria-hidden="true"
                                                className={`shrink-0 transition-colors duration-150 ${current ? "text-white" : "text-zinc-500 group-hover/row:text-zinc-200 group-focus-visible/row:text-zinc-200"}`}
                                            />
                                            <span className="flex-1 min-w-0 truncate">{label}</span>
                                            {current ? (
                                                <span className="w-[6px] h-[6px] shrink-0 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,.8)]" aria-hidden="true" />
                                            ) : (
                                                <ChevronRight
                                                    size={14}
                                                    aria-hidden="true"
                                                    className="shrink-0 text-zinc-400 opacity-0 -translate-x-[4px] transition-[opacity,translate] duration-200 motion-reduce:transition-none group-hover/row:opacity-100 group-hover/row:translate-x-0 group-focus-visible/row:opacity-100 group-focus-visible/row:translate-x-0"
                                                />
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>,
                document.body
            )}

            {/* ── Account menu (from the avatar) ── */}
            {userMenu && createPortal(
                <div
                    ref={userMenuRef}
                    role="menu"
                    aria-label="Account"
                    className={`no-print print:hidden fixed z-[46] w-[240px] rounded-[16px] border ${C.border} ${C.surface} backdrop-blur-xl p-[16px] text-white shadow-[0_24px_60px_-12px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.05)] space-y-3 motion-safe:animate-[rail-tooltip-in_160ms_cubic-bezier(0.16,1,0.3,1)_both]`}
                    style={{ bottom: userMenu.bottom, left: floatLeft }}
                >
                    <div className="pb-3 border-b border-zinc-800 flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full ${C.avatar} flex items-center justify-center shrink-0 shadow-lg text-white font-bold text-lg`}>
                            {userInitial}
                        </div>
                        <div className="flex flex-col overflow-hidden">
                            <span className="text-sm font-bold text-white truncate">{displayName}</span>
                            <span className="text-[11px] text-zinc-400 truncate">{displayEmail}</span>
                            <span className="text-[11px] text-purple-400 capitalize font-medium">{userRoleLabel}</span>
                        </div>
                    </div>

                    {accountMenu.length > 0 && (
                        <div className="pb-3 border-b border-zinc-800 flex flex-col gap-[2px] max-h-[50vh] overflow-y-auto">
                            {accountMenu.map((item) => {
                                const rowClass = (active) => `flex items-center gap-3 px-2.5 py-2 rounded-[10px] text-[13px] no-underline transition-colors ${active ? "bg-[#a855f7] text-white!" : "text-zinc-300! hover:bg-[#27272a] hover:text-white!"}`;
                                const { Icon } = item;
                                if (isGroup(item)) {
                                    return (
                                        <div key={item.key} className="flex flex-col gap-[2px] pt-1">
                                            <div className="flex items-center gap-3 px-2.5 py-1 text-[11px] uppercase tracking-wide text-zinc-500 font-semibold">
                                                <Icon size={14} aria-hidden="true" />
                                                <span>{item.label}</span>
                                            </div>
                                            {item.links.map(({ to, label, Icon: LinkIcon }) => (
                                                <Link key={to} to={to} role="menuitem" onClick={() => setUserMenu(null)} className={`${rowClass(isRowCurrent(to, activePath))} pl-6`}>
                                                    <LinkIcon size={15} aria-hidden="true" />
                                                    <span>{label}</span>
                                                </Link>
                                            ))}
                                        </div>
                                    );
                                }
                                return (
                                    <Link key={item.key} to={item.to} role="menuitem" onClick={() => setUserMenu(null)} className={rowClass(isLinkActive(item, activePath))}>
                                        <Icon size={16} aria-hidden="true" />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    )}

                    <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="sidebar-button w-full py-2.5 bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white! font-semibold rounded-[12px] text-[12px] transition-colors flex! items-center justify-center gap-2 shadow-md! border-0! cursor-pointer"
                    >
                        <LogOut size={14} aria-hidden="true" />
                        <span>Logout</span>
                    </button>
                </div>,
                document.body
            )}
        </>
    );
};

export default Nav;
