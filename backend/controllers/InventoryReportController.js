import ShoeItem from "../model/ShoeItem.js";
import ItemGroup from "../model/ItemGroup.js";
import SalesInvoice from "../model/SalesInvoice.js";
import Transaction from "../model/Transaction.js";
import TransferOrder from "../model/TransferOrder.js";
import PurchaseReceive from "../model/PurchaseReceive.js";
import MongoInventoryAdjustment from "../model/InventoryAdjustment.js";
import Bill from "../model/Bill.js";
import VendorCredit from "../model/VendorCredit.js";

// Helper function to get inventory adjustments from MongoDB
const getInventoryAdjustments = async (whereConditions) => {
  try {
    const mongoWhereConditions = { ...whereConditions };

    if (whereConditions.createdAt) {
      mongoWhereConditions.createdAt = {};
      if (whereConditions.createdAt.gte || whereConditions.createdAt['$gte']) {
        mongoWhereConditions.createdAt.$gte = whereConditions.createdAt.gte || whereConditions.createdAt['$gte'];
      }
      if (whereConditions.createdAt.lte || whereConditions.createdAt['$lte']) {
        mongoWhereConditions.createdAt.$lte = whereConditions.createdAt.lte || whereConditions.createdAt['$lte'];
      }
    }

    if (whereConditions.itemId) {
      mongoWhereConditions['items.itemId'] = whereConditions.itemId;
      delete mongoWhereConditions.itemId;
    }

    const mongoAdjustments = await MongoInventoryAdjustment.find(mongoWhereConditions);

    return mongoAdjustments.map(doc => ({
      id: doc._id.toString(),
      items: doc.items || [],
      warehouse: doc.warehouse,
      status: doc.status,
      createdAt: doc.createdAt,
      adjustmentType: doc.adjustmentType,
    }));
  } catch (mongoError) {
    console.error(`❌ MongoDB inventory adjustments query failed:`, mongoError.message);
    return [];
  }
};

// Warehouse name normalization mapping (same as ShoeItemController)
const WAREHOUSE_NAME_MAPPING = {
  "Grooms Trivandum": "Grooms Trivandrum",
  "Grooms Trivandrum": "Grooms Trivandrum",
  "SG-Trivandrum": "Grooms Trivandrum",
  "G.Palakkad": "Palakkad Branch",
  "G.Palakkad ": "Palakkad Branch",
  "GPalakkad": "Palakkad Branch",
  "Palakkad Branch": "Palakkad Branch",
  "Warehouse": "Warehouse",
  "warehouse": "Warehouse",
  "WAREHOUSE": "Warehouse",
  "G.Calicut": "Calicut",
  "G.Calicut ": "Calicut",
  "GCalicut": "Calicut",
  "Calicut": "Calicut",
  "G.Manjeri": "Manjery Branch",
  "G.Manjery": "Manjery Branch",
  "GManjeri": "Manjery Branch",
  "GManjery": "Manjery Branch",
  "Manjery Branch": "Manjery Branch",
  "G.Kannur": "Kannur Branch",
  "GKannur": "Kannur Branch",
  "Kannur Branch": "Kannur Branch",
  "G.Edappal": "Edappal Branch",
  "GEdappal": "Edappal Branch",
  "Edappal Branch": "Edappal Branch",
  "G.Edappally": "Edapally Branch",
  "G-Edappally": "Edapally Branch",
  "GEdappally": "Edapally Branch",
  "Edapally Branch": "Edapally Branch",
  "G.Kalpetta": "Kalpetta Branch",
  "GKalpetta": "Kalpetta Branch",
  "Kalpetta Branch": "Kalpetta Branch",
  "G.Kottakkal": "Kottakkal Branch",
  "GKottakkal": "Kottakkal Branch",
  "Kottakkal Branch": "Kottakkal Branch",
  "Z.Kottakkal": "Kottakkal Branch",
  "G.Perinthalmanna": "Perinthalmanna Branch",
  "GPerinthalmanna": "Perinthalmanna Branch",
  "Perinthalmanna Branch": "Perinthalmanna Branch",
  "Z.Perinthalmanna": "Perinthalmanna Branch",
  "G.Chavakkad": "Chavakkad Branch",
  "GChavakkad": "Chavakkad Branch",
  "Chavakkad Branch": "Chavakkad Branch",
  "G.Thrissur": "Thrissur Branch",
  "GThrissur": "Thrissur Branch",
  "Thrissur Branch": "Thrissur Branch",
  "G.Perumbavoor": "Perumbavoor Branch",
  "GPerumbavoor": "Perumbavoor Branch",
  "Perumbavoor Branch": "Perumbavoor Branch",
  "G.Kottayam": "Kottayam Branch",
  "GKottayam": "Kottayam Branch",
  "Kottayam Branch": "Kottayam Branch",
  "G.Kottayam Branch": "Kottayam Branch", // Map the duplicate to the correct name
  "G.MG Road": "MG Road Branch",
  "G.Mg Road": "MG Road Branch",
  "GMG Road": "MG Road Branch",
  "GMg Road": "MG Road Branch",
  "MG Road": "MG Road Branch",
  "SuitorGuy MG Road": "MG Road Branch", // Normalize the old name to the correct one
  // Also include "SuitorGuy MG Road" as a valid variation since items might be stored with this name
  "MG Road Branch": "MG Road Branch",
  "HEAD OFFICE01": "Head Office",
  "Head Office": "Head Office",
  "Z-Edapally1": "Warehouse",
  "Z- Edappal": "Warehouse",
  "Production": "Warehouse",
  "Office": "Warehouse",
  "G.Vadakara": "Vadakara Branch", // Fixed: was incorrectly mapped to Warehouse
  "GVadakara": "Vadakara Branch",
  "Vadakara Branch": "Vadakara Branch",
  // Fix corrupted warehouse names
  "arehouse Branch": "Warehouse", // Missing 'W' at the beginning
  "-Kalpetta Branch": "Kalpetta Branch", // Remove leading dash
  "-Kannur Branch": "Kannur Branch", // Remove leading dash
};

const normalizeWarehouseName = (warehouseName) => {
  if (!warehouseName) return null;
  const trimmed = warehouseName.toString().trim();
  if (WAREHOUSE_NAME_MAPPING[trimmed]) {
    return WAREHOUSE_NAME_MAPPING[trimmed];
  }
  const lowerName = trimmed.toLowerCase();
  for (const [key, value] of Object.entries(WAREHOUSE_NAME_MAPPING)) {
    if (key.toLowerCase() === lowerName) {
      return value;
    }
  }
  return trimmed;
};

// Get all possible warehouse name variations for a given warehouse
const getWarehouseNameVariations = (warehouseName) => {
  if (!warehouseName) return [];
  const normalized = normalizeWarehouseName(warehouseName);
  const variations = [normalized, warehouseName];
  
  // Add all keys from mapping that map to the normalized name
  for (const [key, value] of Object.entries(WAREHOUSE_NAME_MAPPING)) {
    if (value === normalized && !variations.includes(key)) {
      variations.push(key);
    }
  }
  
  // Also add case-insensitive variations
  const lowerNormalized = normalized.toLowerCase();
  for (const [key, value] of Object.entries(WAREHOUSE_NAME_MAPPING)) {
    if (value.toLowerCase() === lowerNormalized && !variations.includes(key)) {
      variations.push(key);
    }
  }
  
  // Special handling for MG Road - include "SuitorGuy MG Road" as it's used in other controllers
  if (normalized === "MG Road Branch" || warehouseName.toLowerCase().includes("mg road")) {
    if (!variations.includes("SuitorGuy MG Road")) {
      variations.push("SuitorGuy MG Road");
    }
    if (!variations.includes("MG Road")) {
      variations.push("MG Road");
    }
    if (!variations.includes("G.MG Road")) {
      variations.push("G.MG Road");
    }
    if (!variations.includes("G.Mg Road")) {
      variations.push("G.Mg Road");
    }
  }
  
  return [...new Set(variations)]; // Remove duplicates
};

// Get Inventory Summary Report
export const getInventorySummary = async (req, res) => {
  try {
    const { locCode, warehouse, allowedLocCodes } = req.query;
    const userId = req.query.userId || req.body.userId;

    // Check if user is admin
    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;

    // Cluster manager: has allowedLocCodes and is not a main admin
    const clusterStoreLabels = allowedLocCodes ? allowedLocCodes.split(',').map(s => s.trim()) : [];
    const isClusterManager = !isMainAdmin && clusterStoreLabels.length > 0;
    const clusterNormalizedStores = clusterStoreLabels.map(label => normalizeWarehouseName(label)).filter(Boolean);
    // All warehouse name variations for cluster's allowed stores
    const clusterWarehouseVariations = clusterStoreLabels.flatMap(label => getWarehouseNameVariations(label));

    let query = {};

    // For store users (non-admin), filter by their locCode
    if (!isAdmin && locCode && locCode !== '858' && locCode !== '103') {
      query.$or = [
        { warehouse: locCode },
        { branch: locCode },
        { locCode: locCode }
      ];
    }
    // For admin users, filter by selected warehouse if specified and not "All Stores"
    else if (isAdmin && warehouse && warehouse !== "All Stores") {
      query.$or = [
        { warehouse: warehouse },
        { branch: warehouse },
        { locCode: warehouse }
      ];
    }

    // For store users, filter items that have stock in their warehouse
    // For admin users viewing all stores, get all items
    let items;
    
    // Normalize warehouse name
    const normalizedWarehouse = warehouse ? normalizeWarehouseName(warehouse) : null;
    const warehouseVariations = warehouse ? getWarehouseNameVariations(warehouse) : [];
    
    console.log("🔍 Original warehouse:", warehouse);
    console.log("🔍 Normalized warehouse:", normalizedWarehouse);
    console.log("🔍 Warehouse variations:", warehouseVariations);
    console.log("🔍 User locCode:", locCode);
    console.log("🔍 Is Admin:", isAdmin);
    console.log("🔍 Is Main Admin:", isMainAdmin);
    
    // Helper function to check if warehouse matches
    const warehouseMatches = (wsWarehouse) => {
      if (!wsWarehouse) return false;
      const wsWarehouseStr = wsWarehouse.toString().trim();
      const normalizedWs = normalizeWarehouseName(wsWarehouseStr);
      
      // Check if the warehouse matches any of the variations or the normalized name
      return warehouseVariations.includes(wsWarehouseStr) || 
             warehouseVariations.includes(normalizedWs) ||
             normalizedWs === normalizedWarehouse;
    };
    
    // Fetch standalone items - Use multiple strategies to find items
    let standaloneItems = [];
    if (isClusterManager && warehouse === "All Stores") {
      // Cluster manager viewing all their stores: fetch all items, filter by any of their allowed warehouses
      standaloneItems = await ShoeItem.find({});
      standaloneItems = standaloneItems.filter(item =>
        (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          const norm = normalizeWarehouseName(ws.warehouse.toString().trim());
          return clusterNormalizedStores.includes(norm);
        })
      );
      console.log(`🔒 Cluster manager: ${standaloneItems.length} items across allowed stores`);
    } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
      // For store users, get ALL items first, then filter by warehouseStocks in memory
      // This ensures we only show items that have stock entries for their specific warehouse
      standaloneItems = await ShoeItem.find({});
      console.log(`📦 Fetched ALL ${standaloneItems.length} items for store user (will filter by warehouseStocks)`);
      
      // CRITICAL FIX: Filter to only include items that have warehouseStocks for this specific warehouse
      standaloneItems = standaloneItems.filter(item => {
        return (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          return warehouseMatches(ws.warehouse);
        });
      });
      console.log(`🔒 After filtering: ${standaloneItems.length} items have stock entries for this warehouse`);
    } else if (isAdmin && warehouse && warehouse !== "All Stores") {
      // For admin viewing specific warehouse, get ALL items first
      // We'll filter warehouseStocks in memory to show only selected warehouse stock
      standaloneItems = await ShoeItem.find({});
      console.log(`📦 Fetched ALL ${standaloneItems.length} items (will filter warehouseStocks in memory)`);
      
      // CRITICAL FIX: Filter to only include items that have warehouseStocks for the selected warehouse
      const beforeFilter = standaloneItems.length;
      standaloneItems = standaloneItems.filter(item => {
        const itemWarehouses = (item.warehouseStocks || []).map(ws => ws.warehouse).join(", ");
        const hasMatch = (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          const matches = warehouseMatches(ws.warehouse);
          return matches;
        });
        
        // Debug ALL items to see what's happening
        if (!hasMatch) {
          console.log(`      ❌ Filtering out "${item.itemName || item.name}" - warehouses: [${itemWarehouses}]`);
        } else {
          console.log(`      ✅ Keeping "${item.itemName || item.name}" - warehouses: [${itemWarehouses}]`);
        }
        
        return hasMatch;
      });
      console.log(`🔒 After filtering: ${standaloneItems.length} items have stock entries for ${warehouse} (was ${beforeFilter})`);
    } else {
      // For "All Stores" view, get all items
      standaloneItems = await ShoeItem.find({});
    }
    
    console.log(`📦 Found ${standaloneItems.length} standalone items`);
    
    // Debug: Log warehouse names found in the first 5 items
    if (standaloneItems.length > 0 && standaloneItems.length <= 10) {
      standaloneItems.forEach((item, idx) => {
        const warehouses = item.warehouseStocks?.map(ws => ws.warehouse).join(", ") || "none";
        console.log(`   Item ${idx + 1}: "${item.itemName || item.name}" - warehouses: [${warehouses}]`);
      });
    }
    
    // Fetch items from item groups
    const itemGroups = await ItemGroup.find({ isActive: { $ne: false } });
    let groupItems = [];
    let groupItemsChecked = 0;
    let groupItemsIncluded = 0;
    
    itemGroups.forEach(group => {
      if (group.items && Array.isArray(group.items)) {
        group.items.forEach((item, index) => {
          groupItemsChecked++;
          let shouldInclude = true;
          
          if (isClusterManager && warehouse === "All Stores") {
            // Cluster manager: include items that have stock in any of their allowed stores
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                const norm = normalizeWarehouseName(ws.warehouse.toString().trim());
                return clusterNormalizedStores.includes(norm);
              });
            shouldInclude = hasStock;
          } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                return warehouseMatches(ws.warehouse);
              });
            shouldInclude = hasStock;
            
            // Debug logging for store users
            if (groupItemsChecked <= 3) {
              console.log(`   🔍 Group item "${item.name}": hasStock=${hasStock}, warehouses=[${(item.warehouseStocks || []).map(ws => ws.warehouse).join(", ")}]`);
            }
          } else if (isAdmin && warehouse && warehouse !== "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                const matches = warehouseMatches(ws.warehouse);
                return matches;
              });
            shouldInclude = hasStock;
            
            // Debug logging for admin viewing specific warehouse
            if (groupItemsChecked <= 3) {
              const itemWarehouses = (item.warehouseStocks || []).map(ws => ws.warehouse).join(", ");
              console.log(`   🔍 Group item "${item.name}": hasStock=${hasStock}, warehouses=[${itemWarehouses}]`);
            }
          }
          
          if (shouldInclude) {
            groupItemsIncluded++;
            const standaloneItem = {
              _id: item._id || `${group._id}_${index}`,
              itemName: item.name || "",
              sku: item.sku || "",
              costPrice: item.costPrice || 0,
              sellingPrice: item.sellingPrice || 0,
              category: group.category || "",
              warehouseStocks: item.warehouseStocks || [],
              itemGroupId: group._id,
              itemGroupName: group.name,
              isFromGroup: true,
              createdAt: group.createdAt,
            };
            groupItems.push(standaloneItem);
          }
        });
      }
    });
    
    console.log(`📦 Found ${groupItems.length} items from groups (checked ${groupItemsChecked}, included ${groupItemsIncluded})`);
    
    items = [...standaloneItems.map(item => ({ ...item.toObject ? item.toObject() : item, isFromGroup: false })), ...groupItems];
    
    console.log(`📦 Total items after combining standalone and group items: ${items.length}`);
    
    const isStoreLevel = !isAdmin && !isMainAdmin;

    const inventorySummary = items.map(item => {
      let totalStock = 0;
      let totalValue = 0;
      
      // Determine which warehouse stocks to count based on user role and selection
      let warehouseStocksToShow = item.warehouseStocks || [];
      
      // If a specific warehouse is selected (not "All Stores"), only count that warehouse's stock
      if (warehouse && warehouse !== "All Stores") {
        warehouseStocksToShow = (item.warehouseStocks || []).filter(ws => {
          if (!ws || !ws.warehouse) return false;
          return warehouseMatches(ws.warehouse);
        });
      } else if (isClusterManager) {
        // Cluster manager viewing all their stores: only show stock for their allowed warehouses
        warehouseStocksToShow = (item.warehouseStocks || []).filter(ws => {
          if (!ws || !ws.warehouse) return false;
          const norm = normalizeWarehouseName(ws.warehouse.toString().trim());
          return clusterNormalizedStores.includes(norm);
        });
      } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
        // Store user - only show their warehouse stock
        warehouseStocksToShow = (item.warehouseStocks || []).filter(ws => {
          if (!ws || !ws.warehouse) return false;
          return warehouseMatches(ws.warehouse);
        });
      }

      if (warehouseStocksToShow && Array.isArray(warehouseStocksToShow)) {
        warehouseStocksToShow.forEach(ws => {
          const stock = parseFloat(ws.stockOnHand) || parseFloat(ws.stock) || 0;
          const cost = parseFloat(item.costPrice) || 0;
          const sellingPrice = parseFloat(item.sellingPrice) || 0;
          totalStock += stock;
          // For store-level logins, calculate using sellingPrice; for admin/warehouse, use costPrice
          const unitPrice = isStoreLevel ? (sellingPrice || cost) : cost;
          totalValue += stock * unitPrice;
        });
      }

      return {
        itemId: item._id,
        itemName: item.itemName || item.name,
        sku: item.sku,
        category: item.category,
        cost: isStoreLevel ? undefined : (parseFloat(item.costPrice) || 0),
        sellingPrice: parseFloat(item.sellingPrice) || 0,
        totalStock,
        totalValue,
        warehouseStocks: warehouseStocksToShow,
        branch: item.branch || item.warehouse,
        _hasMatchingWarehouseStock: warehouseStocksToShow && warehouseStocksToShow.length > 0,
        // Include group information for sorting
        itemGroupId: item.itemGroupId || null,
        itemGroupName: item.itemGroupName || null,
        isFromGroup: item.isFromGroup || false
      };
    }).filter(item => {
      // For specific warehouse view, only include items that have warehouseStocks matching the warehouse
      // This ensures we only show items that actually have stock entries for MG Road
      if (warehouse && warehouse !== "All Stores") {
        // Only include items that have at least one matching warehouse stock entry for MG Road
        // (even if the stock is 0, as long as the entry exists)
        return item._hasMatchingWarehouseStock === true;
      }
      return true; // Include all items for "All Stores" view
    });

    const totalItems = inventorySummary.length;
    const totalStockValue = inventorySummary.reduce((sum, item) => sum + item.totalValue, 0);
    const totalQuantity = inventorySummary.reduce((sum, item) => sum + item.totalStock, 0);
    
    console.log(`📊 Final inventory summary: ${totalItems} items, ${totalQuantity} total quantity, ₹${totalStockValue} total value`);
    console.log(`📋 Item names: ${inventorySummary.map(i => i.itemName).join(", ")}`);

    // Helper function to extract size number from item name or SKU
    const extractSizeFromName = (itemName, sku) => {
      // Try to extract size from SKU first (e.g., BLF6-1010 -> 6)
      if (sku) {
        const skuSizeMatch = sku.match(/([A-Z]+)(\d+)-/);
        if (skuSizeMatch) {
          return parseInt(skuSizeMatch[2]);
        }
      }
      
      // Try to extract size from item name using multiple patterns
      if (itemName) {
        // Pattern 1: "Item Name - Size" (e.g., "TAN LOAFER 4018 - 10" -> 10)
        const dashSizeMatch = itemName.match(/\s-\s(\d+)$/);
        if (dashSizeMatch) {
          return parseInt(dashSizeMatch[1]);
        }
        
        // Pattern 2: "Item Name/Size" (e.g., "Shoes Formal-1010 - Black/6" -> 6)
        const slashSizeMatch = itemName.match(/\/(\d+)$/);
        if (slashSizeMatch) {
          return parseInt(slashSizeMatch[1]);
        }
        
        // Pattern 3: "Item Name Size" (e.g., "TAN LOAFER 4018 10" -> 10)
        const spaceSizeMatch = itemName.match(/\s(\d+)$/);
        if (spaceSizeMatch) {
          return parseInt(spaceSizeMatch[1]);
        }
        
        // Pattern 4: Extract from SKU-like patterns in name (e.g., "T-AL6-4018" -> 6)
        const skuInNameMatch = itemName.match(/[A-Z]+-[A-Z]*(\d+)-/);
        if (skuInNameMatch) {
          return parseInt(skuInNameMatch[1]);
        }
      }
      
      return 999; // Default for items without recognizable size
    };

    // Sort items to keep group items together with proper size ordering
    // 1. Items from the same group are grouped together (by itemGroupId)
    // 2. Within each group, sort by item name alphabetically, then by size numerically
    // 3. Standalone items come after grouped items, sorted alphabetically then by size
    const sortedItems = inventorySummary.sort((a, b) => {
      const aGroupId = a.itemGroupId || null;
      const bGroupId = b.itemGroupId || null;
      
      // If both items are from groups
      if (aGroupId && bGroupId) {
        // If same group, sort by item name first, then by size
        if (aGroupId === bGroupId) {
          // First sort by base item name (without size)
          const aBaseName = (a.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
          const bBaseName = (b.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
          
          if (aBaseName !== bBaseName) {
            return aBaseName.localeCompare(bBaseName);
          }
          
          // Same base name, sort by size numerically
          const aSize = extractSizeFromName(a.itemName, a.sku);
          const bSize = extractSizeFromName(b.itemName, b.sku);
          return aSize - bSize;
        }
        
        // Different groups - sort by group name first
        const aGroupName = a.itemGroupName || '';
        const bGroupName = b.itemGroupName || '';
        if (aGroupName !== bGroupName) {
          return aGroupName.localeCompare(bGroupName);
        }
        
        // Same group name but different IDs, sort by item name then size
        const aBaseName = (a.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
        const bBaseName = (b.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
        
        if (aBaseName !== bBaseName) {
          return aBaseName.localeCompare(bBaseName);
        }
        
        const aSize = extractSizeFromName(a.itemName, a.sku);
        const bSize = extractSizeFromName(b.itemName, b.sku);
        return aSize - bSize;
      }
      
      // If only one is from a group, group items come first
      if (aGroupId && !bGroupId) return -1;
      if (!aGroupId && bGroupId) return 1;
      
      // Both are standalone items - sort by item name alphabetically, then by size
      const aBaseName = (a.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
      const bBaseName = (b.itemName || '').replace(/\s-\s\d+$/, '').replace(/\/\d+$/, '').replace(/\s\d+$/, '').trim();
      
      if (aBaseName !== bBaseName) {
        return aBaseName.localeCompare(bBaseName);
      }
      
      const aSize = extractSizeFromName(a.itemName, a.sku);
      const bSize = extractSizeFromName(b.itemName, b.sku);
      return aSize - bSize;
    });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalItems,
          totalQuantity,
          totalStockValue
        },
        items: sortedItems
      }
    });
  } catch (error) {
    console.error("Get inventory summary error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Stock Summary Report
// Product (group) name and size of a stock item, for the Stock Summary
// product × size table. Same rules as the Sales by Group report: the item
// group's name, else the item name without a trailing size ("Tan Loafer - 8" → "Tan Loafer");
// the size from the item's Size attribute / size field, else that trailing number.
const SIZE_SUFFIX = /[\s\/\-]+(\d+)$/;
const stockGroupAndSize = (item) => {
  const rawName = String(item.itemName || item.name || "").trim();
  const groupName = item.itemGroupName || item.groupName || rawName.replace(SIZE_SUFFIX, "").trim() || rawName || "Unnamed";
  const size = String(item.size || "").trim() || (rawName.match(SIZE_SUFFIX) || [])[1] || "N/A";
  return { groupName, size };
};

export const getStockSummary = async (req, res) => {
  try {
    const { locCode, warehouse, category, allowedLocCodes } = req.query;
    const userId = req.query.userId || req.body.userId;

    // Check if user is admin
    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;
    
    // Parse allowedLocCodes if provided (for cluster managers) — these are store labels
    const clusterAllowedLocCodes = allowedLocCodes ? allowedLocCodes.split(',').map(code => code.trim()) : [];
    // Normalize cluster store labels to canonical warehouse names
    const clusterNormalizedStores = clusterAllowedLocCodes
      .map(label => normalizeWarehouseName(label))
      .filter(Boolean);
    const isClusterManager = !isMainAdmin && clusterNormalizedStores.length > 0;

    // Normalize warehouse name
    const normalizedWarehouse = warehouse ? normalizeWarehouseName(warehouse) : null;
    const warehouseVariations = warehouse ? getWarehouseNameVariations(warehouse) : [];
    
    // Helper function to check if warehouse matches
    const warehouseMatches = (wsWarehouse) => {
      if (!wsWarehouse) return false;
      const wsWarehouseStr = wsWarehouse.toString().trim();
      const normalizedWs = normalizeWarehouseName(wsWarehouseStr);
      
      // Check if the warehouse matches any of the variations or the normalized name
      return warehouseVariations.includes(wsWarehouseStr) || 
             warehouseVariations.includes(normalizedWs) ||
             normalizedWs === normalizedWarehouse;
    };
    
    // Fetch standalone items
    let standaloneItems = [];
    if (isClusterManager && warehouse === "All Stores") {
      // Cluster manager: fetch all items, filter by their allowed stores
      standaloneItems = await ShoeItem.find({});
      standaloneItems = standaloneItems.filter(item =>
        (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          const norm = normalizeWarehouseName(ws.warehouse.toString().trim());
          return clusterNormalizedStores.includes(norm);
        })
      );
      console.log(`🔒 Cluster manager: ${standaloneItems.length} standalone items across allowed stores`);
    } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
      if (normalizedWarehouse && warehouseVariations.length > 0) {
        standaloneItems = await ShoeItem.find({
          "warehouseStocks.warehouse": { $in: warehouseVariations }
        });
      } else {
        standaloneItems = await ShoeItem.find({
          "warehouseStocks.warehouse": normalizedWarehouse
        });
      }
    } else if (isAdmin && warehouse && warehouse !== "All Stores") {
      // For admin viewing specific warehouse, get ALL items first
      // We'll filter warehouseStocks in memory to show only MG Road stock
      // This ensures we catch items even if they don't have warehouseStocks entries yet
      standaloneItems = await ShoeItem.find({});
      console.log(`📦 Fetched ALL ${standaloneItems.length} items (will filter warehouseStocks in memory)`);
    } else {
      // For "All Stores" view, get all items
      standaloneItems = await ShoeItem.find({});
    }
    
    // Fetch items from item groups
    const itemGroups = await ItemGroup.find({ isActive: { $ne: false } });
    let groupItems = [];
    let groupItemsChecked = 0;
    let groupItemsIncluded = 0;
    
    itemGroups.forEach(group => {
      if (group.items && Array.isArray(group.items)) {
        group.items.forEach((item, index) => {
          groupItemsChecked++;
          let shouldInclude = true;
          
          if (isClusterManager && warehouse === "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                const norm = normalizeWarehouseName(ws.warehouse.toString().trim());
                return clusterNormalizedStores.includes(norm);
              });
            shouldInclude = hasStock;
          } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                const wsWarehouse = ws.warehouse.toString().trim();
                const normalizedWs = normalizeWarehouseName(wsWarehouse);
                return warehouseMatches(wsWarehouse);
              });
            shouldInclude = hasStock;
          } else if (isAdmin && warehouse && warehouse !== "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                return warehouseMatches(ws.warehouse);
              });
            shouldInclude = hasStock;
          }
          
          if (shouldInclude) {
            groupItemsIncluded++;
            // Size: the value under the group's "Size" attribute, if it has one
            const sizeAttrIndex = (group.attributeRows || []).findIndex(r => /size/i.test(r?.attribute || ""));
            const attrSize = sizeAttrIndex >= 0 ? (item.attributeCombination || [])[sizeAttrIndex] : "";
            const standaloneItem = {
              _id: item._id || `${group._id}_${index}`,
              itemName: item.name || "",
              size: attrSize || "",
              sku: item.sku || "",
              costPrice: item.costPrice || 0,
              sellingPrice: item.sellingPrice || 0,
              category: group.category || "",
              warehouseStocks: item.warehouseStocks || [],
              itemGroupId: group._id,
              itemGroupName: group.name,
              isFromGroup: true,
              createdAt: group.createdAt,
            };
            groupItems.push(standaloneItem);
          }
        });
      }
    });
    
    console.log(`📦 Found ${groupItems.length} items from groups (checked ${groupItemsChecked}, included ${groupItemsIncluded})`);
    
    const items = [...standaloneItems.map(item => ({ ...item.toObject ? item.toObject() : item, isFromGroup: false })), ...groupItems];

    // Apply category filter if specified
    let filteredItems = items;
    console.log(`📦 Total items before filtering: ${items.length}`);
    console.log(`📦 Category filter requested: '${category}'`);
    
    if (category && category !== "all") {
      filteredItems = items.filter(item => {
        // First check if item has a proper category field
        const itemCategory = item.category;
        console.log(`📦 Item: ${item.itemName || item.name}, Category: '${itemCategory}'`);
        
        if (itemCategory && itemCategory === category) {
          console.log(`📦 ✅ Category match for '${item.itemName || item.name}': ${itemCategory} === ${category}`);
          return true;
        }
        
        // Fallback to name-based detection for items without category set
        const itemName = (item.itemName || item.name || "").toLowerCase();
        const itemSku = (item.sku || "").toLowerCase();
        
        if (category === "shirt") {
          // Filter for shirt-related items based on name/sku
          const isShirt = itemName.includes("shirt") || 
                         itemName.includes("t-shirt") ||
                         itemName.includes("polo") ||
                         itemSku.includes("shirt") ||
                         // Add more shirt patterns as needed
                         /\b(cotton|linen|silk)\s+(shirt|top)\b/i.test(itemName);
          console.log(`📦 Fallback shirt check for '${itemName}': ${isShirt}`);
          return isShirt;
        } else if (category === "shoe") {
          // Filter for shoe-related items based on name/sku
          const isShoe = itemName.includes("shoe") || 
                        itemName.includes("footwear") || 
                        itemName.includes("sandal") || 
                        itemName.includes("boot") ||
                        itemName.includes("loafer") ||
                        itemName.includes("sneaker") ||
                        itemSku.includes("shoe") ||
                        itemSku.includes("loafer") ||
                        // Check if item name contains common shoe indicators
                        /\b(black|brown|tan|leather)\s+(shoe|formal|loafer|boot)\b/i.test(itemName) ||
                        /\b(shoe|loafer|boot|sandal)\s+\w+\s+\d+/i.test(itemName) ||
                        // Match patterns like "TAN LOAFER 4018" or "Brown Formal 1003"
                        /\b(tan|brown|black|white)\s+(loafer|formal|shoe)\s+\d+/i.test(itemName);
          console.log(`📦 Fallback shoe check for '${itemName}': ${isShoe}`);
          return isShoe;
        }
        return false;
      });
      console.log(`📦 Filtered items by category '${category}': ${filteredItems.length} out of ${items.length} items`);
      
      // Log some examples of what was found
      if (filteredItems.length > 0) {
        console.log(`📦 Sample filtered items:`, filteredItems.slice(0, 5).map(item => item.itemName || item.name));
      }
    }

    // Define all stores that should appear in the report
    const allStoresList = [
      "Warehouse",
      "Grooms Trivandrum",
      "Palakkad Branch",
      "Calicut",
      "Manjery Branch",
      "Kannur Branch",
      "Edappal Branch",
      "Edapally Branch",
      "Kalpetta Branch",
      "Kottakkal Branch",
      "Perinthalmanna Branch",
      "Chavakkad Branch",
      "Thrissur Branch",
      "Perumbavoor Branch",
      "Kottayam Branch",
      "MG Road Branch",
      "Vadakara Branch",
      "Head Office"
    ];

    // If a specific warehouse is selected, only show that one.
    // If cluster manager is viewing "All My Stores", filter to their allowed stores only.
    let storesToShow;
    if (warehouse && warehouse !== "All Stores") {
      storesToShow = [normalizedWarehouse];
    } else if (clusterNormalizedStores.length > 0) {
      // Filter allStoresList to only include the cluster's allowed stores
      storesToShow = allStoresList.filter(storeName => clusterNormalizedStores.includes(storeName));
    } else {
      storesToShow = allStoresList;
    }

    // Initialize warehouseStockMap with selected stores at 0
    const warehouseStockMap = {};
    storesToShow.forEach(storeName => {
      warehouseStockMap[storeName] = {
        warehouse: storeName,
        totalQuantity: 0,
        totalValue: 0,
        itemCount: 0
      };
    });

    const restrictToWarehouse = (!isMainAdmin && !isClusterManager && locCode && locCode !== '858' && locCode !== '103')
      ? normalizedWarehouse
      : null;

    // Product × size pivot of the same stock: { groupName -> { size -> qty } }
    const groupPivot = {};
    const sizeSet = new Set();

    filteredItems.forEach(item => {
      const { groupName, size } = stockGroupAndSize(item);
      if (item.warehouseStocks && Array.isArray(item.warehouseStocks)) {
        item.warehouseStocks.forEach(ws => {
          if (restrictToWarehouse && ws.warehouse !== restrictToWarehouse) return;
          
          // Normalize the warehouse name from the item
          const normalizedWsName = normalizeWarehouseName(ws.warehouse) || ws.warehouse || "Unknown";
          
          // If a specific warehouse is selected, only count stock for that warehouse
          if (warehouse && warehouse !== "All Stores") {
            if (!warehouseMatches(ws.warehouse)) return;
          }
          
          const isStoreLevel = !isAdmin && !isMainAdmin;
          const stock = parseFloat(ws.stockOnHand) || parseFloat(ws.stock) || 0;
          const cost = parseFloat(item.costPrice) || 0;
          const sellingPrice = parseFloat(item.sellingPrice) || 0;
          const unitPrice = isStoreLevel ? (sellingPrice || cost) : cost;

          // Only add to map if it's in our predefined list
          if (warehouseStockMap[normalizedWsName]) {
            warehouseStockMap[normalizedWsName].totalQuantity += stock;
            warehouseStockMap[normalizedWsName].totalValue += stock * unitPrice;
            warehouseStockMap[normalizedWsName].itemCount++;
            if (stock !== 0) {
              if (!groupPivot[groupName]) groupPivot[groupName] = {};
              groupPivot[groupName][size] = (groupPivot[groupName][size] || 0) + stock;
              sizeSet.add(size);
            }
          }
        });
      }
    });

    const stockSummary = Object.values(warehouseStockMap);
    const grandTotal = stockSummary.reduce((sum, ws) => sum + ws.totalValue, 0);
    const grandQuantity = stockSummary.reduce((sum, ws) => sum + ws.totalQuantity, 0);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalWarehouses: stockSummary.length,
          grandTotalQuantity: grandQuantity,
          grandTotalValue: grandTotal
        },
        warehouses: stockSummary.sort((a, b) => b.totalValue - a.totalValue),
        // Same shape as the Sales by Group report: { sizes, rows: [{ groupName, sizes, total }] }
        byGroup: {
          sizes: [...sizeSet].sort((a, b) => {
            const na = Number(a), nb = Number(b);
            if (!isNaN(na) && !isNaN(nb)) return na - nb;
            if (!isNaN(na)) return -1;
            if (!isNaN(nb)) return 1;
            return a.localeCompare(b);
          }),
          rows: Object.entries(groupPivot)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([groupName, sizeCounts]) => ({
              groupName,
              sizes: sizeCounts,
              total: Object.values(sizeCounts).reduce((sum, v) => sum + v, 0),
            })),
        },
      }
    });
  } catch (error) {
    console.error("Get stock summary error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Inventory Valuation Report
export const getInventoryValuation = async (req, res) => {
  try {
    const { locCode, warehouse } = req.query;
    const userId = req.query.userId || req.body.userId;

    // Check if user is admin
    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;

    // Normalize warehouse name
    const normalizedWarehouse = warehouse ? normalizeWarehouseName(warehouse) : null;
    
    // Fetch standalone items
    let standaloneItems = [];
    if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
      standaloneItems = await ShoeItem.find({
        "warehouseStocks.warehouse": normalizedWarehouse
      });
    } else if (isAdmin && warehouse && warehouse !== "All Stores") {
      standaloneItems = await ShoeItem.find({
        "warehouseStocks.warehouse": normalizedWarehouse
      });
    } else {
      standaloneItems = await ShoeItem.find({});
    }
    
    // Fetch items from item groups
    const itemGroups = await ItemGroup.find({ isActive: { $ne: false } });
    let groupItems = [];
    
    itemGroups.forEach(group => {
      if (group.items && Array.isArray(group.items)) {
        group.items.forEach((item, index) => {
          let shouldInclude = true;
          
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => ws.warehouse === normalizedWarehouse);
            shouldInclude = hasStock;
          } else if (isAdmin && warehouse && warehouse !== "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => ws.warehouse === normalizedWarehouse);
            shouldInclude = hasStock;
          }
          
          if (shouldInclude) {
            const standaloneItem = {
              _id: item._id || `${group._id}_${index}`,
              itemName: item.name || "",
              sku: item.sku || "",
              costPrice: item.costPrice || 0,
              sellingPrice: item.sellingPrice || 0,
              category: group.category || "",
              warehouseStocks: item.warehouseStocks || [],
              itemGroupId: group._id,
              itemGroupName: group.name,
              isFromGroup: true,
              createdAt: group.createdAt,
            };
            groupItems.push(standaloneItem);
          }
        });
      }
    });
    
    const items = [...standaloneItems.map(item => ({ ...item.toObject ? item.toObject() : item, isFromGroup: false })), ...groupItems];

    const isStoreLevel = !isAdmin && !isMainAdmin;
    const valuationByCategory = {};
    let totalValuation = 0;

    items.forEach(item => {
      const category = item.category || "Uncategorized";
      let itemValue = 0;

      if (item.warehouseStocks && Array.isArray(item.warehouseStocks)) {
        item.warehouseStocks.forEach(ws => {
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103' && ws.warehouse !== normalizedWarehouse) return;
          const stock = parseFloat(ws.stockOnHand) || parseFloat(ws.stock) || 0;
          const cost = parseFloat(item.costPrice) || 0;
          const sellingPrice = parseFloat(item.sellingPrice) || 0;
          const unitPrice = isStoreLevel ? (sellingPrice || cost) : cost;
          itemValue += stock * unitPrice;
        });
      }

      if (!valuationByCategory[category]) {
        valuationByCategory[category] = {
          category,
          itemCount: 0,
          totalQuantity: 0,
          totalValue: 0
        };
      }

      valuationByCategory[category].itemCount++;
      valuationByCategory[category].totalValue += itemValue;

      if (item.warehouseStocks && Array.isArray(item.warehouseStocks)) {
        item.warehouseStocks.forEach(ws => {
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103' && ws.warehouse !== normalizedWarehouse) return;
          valuationByCategory[category].totalQuantity += parseFloat(ws.stockOnHand) || parseFloat(ws.stock) || 0;
        });
      }

      totalValuation += itemValue;
    });

    const valuationList = Object.values(valuationByCategory)
      .sort((a, b) => b.totalValue - a.totalValue);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCategories: valuationList.length,
          totalValuation,
          averageValuePerCategory: valuationList.length > 0 ? totalValuation / valuationList.length : 0
        },
        categories: valuationList
      }
    });
  } catch (error) {
    console.error("Get inventory valuation error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Inventory Aging Report
export const getInventoryAging = async (req, res) => {
  try {
    const { locCode, warehouse } = req.query;
    const userId = req.query.userId || req.body.userId;

    // Check if user is admin
    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;

    // Normalize warehouse name
    const normalizedWarehouse = warehouse ? normalizeWarehouseName(warehouse) : null;
    
    // Fetch standalone items
    let standaloneItems = [];
    if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
      standaloneItems = await ShoeItem.find({
        "warehouseStocks.warehouse": normalizedWarehouse
      });
    } else if (isAdmin && warehouse && warehouse !== "All Stores") {
      standaloneItems = await ShoeItem.find({
        "warehouseStocks.warehouse": normalizedWarehouse
      });
    } else {
      standaloneItems = await ShoeItem.find({});
    }
    
    // Fetch items from item groups
    const itemGroups = await ItemGroup.find({ isActive: { $ne: false } });
    let groupItems = [];
    
    itemGroups.forEach(group => {
      if (group.items && Array.isArray(group.items)) {
        group.items.forEach((item, index) => {
          let shouldInclude = true;
          
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => ws.warehouse === normalizedWarehouse);
            shouldInclude = hasStock;
          } else if (isAdmin && warehouse && warehouse !== "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => ws.warehouse === normalizedWarehouse);
            shouldInclude = hasStock;
          }
          
          if (shouldInclude) {
            const standaloneItem = {
              _id: item._id || `${group._id}_${index}`,
              itemName: item.name || "",
              sku: item.sku || "",
              costPrice: item.costPrice || 0,
              sellingPrice: item.sellingPrice || 0,
              category: group.category || "",
              warehouseStocks: item.warehouseStocks || [],
              itemGroupId: group._id,
              itemGroupName: group.name,
              isFromGroup: true,
              createdAt: group.createdAt,
            };
            groupItems.push(standaloneItem);
          }
        });
      }
    });
    
    const items = [...standaloneItems.map(item => ({ ...item.toObject ? item.toObject() : item, isFromGroup: false })), ...groupItems];
    
    const isStoreLevel = !isAdmin && !isMainAdmin;
    const now = new Date();

    const agingBuckets = {
      "0-30 days": { count: 0, value: 0, items: [] },
      "31-60 days": { count: 0, value: 0, items: [] },
      "61-90 days": { count: 0, value: 0, items: [] },
      "90+ days": { count: 0, value: 0, items: [] }
    };

    items.forEach(item => {
      const createdDate = new Date(item.createdAt || item.createdDate);
      const daysOld = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));

      let bucket;
      if (daysOld <= 30) bucket = "0-30 days";
      else if (daysOld <= 60) bucket = "31-60 days";
      else if (daysOld <= 90) bucket = "61-90 days";
      else bucket = "90+ days";

      let itemValue = 0;
      let itemQuantity = 0;

      if (item.warehouseStocks && Array.isArray(item.warehouseStocks)) {
        item.warehouseStocks.forEach(ws => {
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103' && ws.warehouse !== normalizedWarehouse) return;
          const stock = parseFloat(ws.stockOnHand) || parseFloat(ws.stock) || 0;
          const cost = parseFloat(item.costPrice) || 0;
          const sellingPrice = parseFloat(item.sellingPrice) || 0;
          const unitPrice = isStoreLevel ? (sellingPrice || cost) : cost;
          itemValue += stock * unitPrice;
          itemQuantity += stock;
        });
      }

      agingBuckets[bucket].count++;
      agingBuckets[bucket].value += itemValue;
      agingBuckets[bucket].items.push({
        itemName: item.itemName,
        sku: item.sku,
        quantity: itemQuantity,
        value: itemValue,
        daysOld
      });
    });

    const agingList = Object.entries(agingBuckets).map(([bucket, data]) => ({
      bucket,
      itemCount: data.count,
      totalValue: data.value,
      items: data.items
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalItems: items.length,
          totalValue: Object.values(agingBuckets).reduce((sum, b) => sum + b.value, 0)
        },
        aging: agingList
      }
    });
  } catch (error) {
    console.error("Get inventory aging error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get Opening Stock Report - Shows total opening stock added by month and store
export const getOpeningStockReport = async (req, res) => {
  try {
    const { locCode, warehouse, month } = req.query;
    const userId = req.query.userId || req.body?.userId;
    
    console.log("📊 Opening Stock Report Request:", { locCode, warehouse, month, userId });
    
    // Date range setup based on month
    let dateFilter = {};
    let displayPeriod = "All time";
    
    if (month) {
      // Month format: "2026-01" for January 2026
      const [year, monthNum] = month.split('-');
      if (year && monthNum && !isNaN(year) && !isNaN(monthNum)) {
        const startDate = new Date(year, monthNum - 1, 1); // First day of month
        const endDate = new Date(year, monthNum, 0); // Last day of month
        
        dateFilter = {
          createdAt: {
            $gte: startDate,
            $lte: endDate
          }
        };
        
        displayPeriod = new Date(year, monthNum - 1).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long' 
        });
      } else {
        console.warn("Invalid month format:", month);
        displayPeriod = "Invalid month format";
      }
    } else {
      // Default to last 12 months
      const twelveMonthsAgo = new Date();
      twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
      dateFilter = {
        createdAt: { $gte: twelveMonthsAgo }
      };
    }

    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;
    const isStoreLevel = !isAdmin && !isMainAdmin;

    // Get standalone items with opening stock created in the date range
    const standaloneItems = await ShoeItem.find({
      'warehouseStocks.openingStock': { $gt: 0 },
      ...dateFilter
    }).select('itemName sku sellingPrice costPrice warehouseStocks createdAt');
    
    // Get item groups with opening stock created in the date range
    const itemGroups = await ItemGroup.find({
      'items.warehouseStocks.openingStock': { $gt: 0 },
      ...dateFilter
    }).select('groupName items.name items.sku items.sellingPrice items.costPrice items.warehouseStocks createdAt');
    
    // Process data by store (no monthly grouping)
    const storeData = {};
    const itemDetails = [];
    let totalOpeningStock = 0;
    let totalOpeningValue = 0;
    
    // Process standalone items
    standaloneItems.forEach(item => {
      item.warehouseStocks.forEach(stock => {
        if (stock.openingStock > 0) {
          const storeName = normalizeWarehouseName(stock.warehouse);
          const stockQty = stock.openingStock || 0;
          const sellingPrice = parseFloat(item.sellingPrice) || 0;
          const costPrice = parseFloat(item.costPrice) || 0;
          const stockValue = isStoreLevel 
            ? (stockQty * (sellingPrice || costPrice))
            : (stock.openingStockValue || (stockQty * costPrice));
          
          // Store totals
          if (!storeData[storeName]) {
            storeData[storeName] = { totalStock: 0, totalValue: 0, itemCount: 0 };
          }
          storeData[storeName].totalStock += stockQty;
          storeData[storeName].totalValue += stockValue;
          storeData[storeName].itemCount += 1;
          
          // Item details
          itemDetails.push({
            itemName: item.itemName,
            sku: item.sku,
            store: storeName,
            openingStock: stockQty,
            openingValue: stockValue,
            createdAt: item.createdAt,
            type: 'standalone'
          });
          
          // Grand totals
          totalOpeningStock += stockQty;
          totalOpeningValue += stockValue;
        }
      });
    });
    
    // Process item groups
    itemGroups.forEach(group => {
      group.items.forEach(item => {
        if (item.warehouseStocks) {
          item.warehouseStocks.forEach(stock => {
            if (stock.openingStock > 0) {
              const storeName = normalizeWarehouseName(stock.warehouse);
              const stockQty = stock.openingStock || 0;
              const sellingPrice = parseFloat(item.sellingPrice) || 0;
              const costPrice = parseFloat(item.costPrice) || 0;
              const stockValue = isStoreLevel 
                ? (stockQty * (sellingPrice || costPrice))
                : (stock.openingStockValue || (stockQty * costPrice));
              
              // Store totals
              if (!storeData[storeName]) {
                storeData[storeName] = { totalStock: 0, totalValue: 0, itemCount: 0 };
              }
              storeData[storeName].totalStock += stockQty;
              storeData[storeName].totalValue += stockValue;
              storeData[storeName].itemCount += 1;
              
              // Item details
              itemDetails.push({
                itemName: item.name,
                sku: item.sku,
                store: storeName,
                openingStock: stockQty,
                openingValue: stockValue,
                createdAt: group.createdAt,
                type: 'grouped',
                groupName: group.groupName
              });
              
              // Grand totals
              totalOpeningStock += stockQty;
              totalOpeningValue += stockValue;
            }
          });
        }
      });
    });
    
    // Convert to arrays and sort
    const storeReport = Object.entries(storeData).map(([store, data]) => ({
      store,
      totalStock: data.totalStock,
      totalValue: data.totalValue,
      itemCount: data.itemCount
    })).sort((a, b) => b.totalStock - a.totalStock);
    
    // Sort item details by creation date (newest first)
    itemDetails.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    // Filter by warehouse if specified
    let filteredStoreReport = storeReport;
    let filteredItemDetails = itemDetails;
    
    const targetWh = (warehouse && warehouse !== 'all' && warehouse !== 'Warehouse' && warehouse !== 'All Stores')
      ? normalizeWarehouseName(warehouse)
      : (!isAdmin && locCode ? normalizeWarehouseName(locCode) : null);

    if (targetWh) {
      filteredStoreReport = storeReport.filter(store => store.store === targetWh);
      filteredItemDetails = itemDetails.filter(item => item.store === targetWh);
      
      // Recalculate totals for filtered data
      totalOpeningStock = filteredItemDetails.reduce((sum, item) => sum + item.openingStock, 0);
      totalOpeningValue = filteredItemDetails.reduce((sum, item) => sum + item.openingValue, 0);
    }
    
    console.log("📊 Opening Stock Report Generated:", {
      totalItems: filteredItemDetails.length,
      totalStores: filteredStoreReport.length,
      grandTotalStock: totalOpeningStock,
      grandTotalValue: totalOpeningValue,
      period: displayPeriod
    });
    
    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalOpeningStock,
          totalOpeningValue,
          totalItems: filteredItemDetails.length,
          totalStores: filteredStoreReport.length,
          period: displayPeriod
        },
        storeReport: filteredStoreReport,
        itemDetails: filteredItemDetails
      }
    });
    
  } catch (error) {
    console.error("❌ Get opening stock report error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error", 
      error: error.message 
    });
  }
};

// Get Stock On Hand Report - Shows available stock for a specific date range
export const getStockOnHandReport = async (req, res) => {
  try {
    const { locCode, warehouse, startDate, endDate } = req.query;
    const userId = req.query.userId || req.body.userId;

    console.log("📊 Stock On Hand Report Request:", { locCode, warehouse, startDate, endDate });

    // Check if user is admin
    const adminEmails = ['officebrynex@gmail.com'];
    const isAdminEmail = userId && adminEmails.some(email => userId.toLowerCase() === email.toLowerCase());
    const isAdmin = isAdminEmail || (locCode && (locCode === '858' || locCode === '103'));
    const isMainAdmin = isAdmin;
    
    // Date range setup
    let endDateObj = new Date();
    let startDateObj = null;
    let displayPeriod = "Current Stock";
    
    if (endDate) {
      endDateObj = new Date(endDate);
      endDateObj.setHours(23, 59, 59, 999); // End of day
      displayPeriod = `Stock as of ${endDateObj.toLocaleDateString('en-IN')}`;
    }
    
    if (startDate) {
      startDateObj = new Date(startDate);
      startDateObj.setHours(0, 0, 0, 0); // Start of day
      displayPeriod = `Stock from ${startDateObj.toLocaleDateString('en-IN')} to ${endDateObj.toLocaleDateString('en-IN')}`;
    } else {
      // If no start date provided, use a date far in the past to capture all movements
      startDateObj = new Date('2020-01-01');
      startDateObj.setHours(0, 0, 0, 0);
    }
    
    // Normalize warehouse name
    const normalizedWarehouse = warehouse ? normalizeWarehouseName(warehouse) : null;
    const warehouseVariations = warehouse ? getWarehouseNameVariations(warehouse) : [];
    
    // Helper function to check if warehouse matches
    const warehouseMatches = (wsWarehouse) => {
      if (!wsWarehouse) return false;
      const wsWarehouseStr = wsWarehouse.toString().trim();
      const normalizedWs = normalizeWarehouseName(wsWarehouseStr);
      
      return warehouseVariations.includes(wsWarehouseStr) || 
             warehouseVariations.includes(normalizedWs) ||
             normalizedWs === normalizedWarehouse;
    };
    
    // Fetch standalone items
    let standaloneItems = [];
    if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
      standaloneItems = await ShoeItem.find({});
      standaloneItems = standaloneItems.filter(item => {
        return (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          return warehouseMatches(ws.warehouse);
        });
      });
    } else if (isAdmin && warehouse && warehouse !== "All Stores") {
      standaloneItems = await ShoeItem.find({});
      standaloneItems = standaloneItems.filter(item => {
        return (item.warehouseStocks || []).some(ws => {
          if (!ws || !ws.warehouse) return false;
          return warehouseMatches(ws.warehouse);
        });
      });
    } else {
      standaloneItems = await ShoeItem.find({});
    }
    
    // Fetch items from item groups
    const itemGroups = await ItemGroup.find({ isActive: { $ne: false } });
    let groupItems = [];
    
    itemGroups.forEach(group => {
      if (group.items && Array.isArray(group.items)) {
        group.items.forEach((item, index) => {
          let shouldInclude = true;
          
          if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                return warehouseMatches(ws.warehouse);
              });
            shouldInclude = hasStock;
          } else if (isAdmin && warehouse && warehouse !== "All Stores") {
            const hasStock = item.warehouseStocks && Array.isArray(item.warehouseStocks) &&
              item.warehouseStocks.some(ws => {
                if (!ws || !ws.warehouse) return false;
                return warehouseMatches(ws.warehouse);
              });
            shouldInclude = hasStock;
          }
          
          if (shouldInclude) {
            const standaloneItem = {
              _id: item._id || `${group._id}_${index}`,
              itemName: item.name || "",
              sku: item.sku || "",
              costPrice: item.costPrice || 0,
              sellingPrice: item.sellingPrice || 0,
              category: group.category || "",
              warehouseStocks: item.warehouseStocks || [],
              itemGroupId: group._id,
              itemGroupName: group.name,
              isFromGroup: true,
              createdAt: group.createdAt,
            };
            groupItems.push(standaloneItem);
          }
        });
      }
    });
    
    const items = [...standaloneItems.map(item => ({ ...item.toObject ? item.toObject() : item, isFromGroup: false })), ...groupItems];
    console.log(`📊 Processing ${items.length} items — fetching all movements in bulk...`);

    // ── Stock movements since the start date ──────────────────────────────
    // Closing stock is worked out backwards from each item's live stock (the
    // figure the Inventory Summary shows) by taking off every movement made
    // after the end date; opening stock then also takes off the movements
    // inside the period. Starting from live stock keeps the two reports in
    // step for today, including stock changed somewhere that leaves no record.
    const since = { $gte: startDateObj };
    const [allPurchaseReceives, allTransferOrders, allSalesInvoices, allAdjustments, allBills, allVendorCredits] = await Promise.all([
      PurchaseReceive.find({ status: 'received', createdAt: since }).select('items toWarehouse createdAt').lean(),
      // draft and in_transit orders have already left the source store; only transferred ones have arrived
      TransferOrder.find({ status: { $in: ['draft', 'in_transit', 'transferred'] }, createdAt: since }).select('items status sourceWarehouse destinationWarehouse createdAt').lean(),
      SalesInvoice.find({ createdAt: since }).select('lineItems category warehouse branch createdAt').lean(),
      MongoInventoryAdjustment.find({ status: 'adjusted', createdAt: since }).select('items warehouse branch createdAt').lean(),
      // Only direct bills add stock; bills raised from a purchase order get it from the receive
      Bill.find({ status: { $in: ['open', 'completed'] }, sourceType: { $in: ['direct', null] }, createdAt: since }).select('items warehouse branch createdAt').lean(),
      VendorCredit.find({ status: 'open', createdAt: since }).select('items warehouse createdAt').lean(),
    ]);

    // Movement lines don't always carry the item's id (adjustments store it as
    // null), so fall back to the item's group and SKU, then its name
    const itemKeyById = new Set();
    const itemKeyByGroupSku = new Map();
    const itemKeyByGroupName = new Map();
    for (const item of items) {
      const key = item._id?.toString();
      if (!key) continue;
      itemKeyById.add(key);
      const groupId = item.itemGroupId?.toString() || '';
      if (item.sku) itemKeyByGroupSku.set(`${groupId}|${item.sku.toLowerCase().trim()}`, key);
      const name = (item.itemName || item.name || '').toLowerCase().trim();
      if (name) itemKeyByGroupName.set(`${groupId}|${name}`, key);
    }
    const resolveItemKey = (id, groupId, sku, name) => {
      if (id && itemKeyById.has(id.toString())) return id.toString();
      const group = groupId ? groupId.toString() : '';
      if (sku) {
        const key = itemKeyByGroupSku.get(`${group}|${sku.toString().toLowerCase().trim()}`);
        if (key) return key;
      }
      if (name) return itemKeyByGroupName.get(`${group}|${name.toString().toLowerCase().trim()}`) || null;
      return null;
    };

    // Signed quantities: positive adds stock to the warehouse, negative takes it out
    const movementsByItem = new Map();
    const addMovement = (key, qty, warehouse, date) => {
      if (!key || !qty) return;
      if (!movementsByItem.has(key)) movementsByItem.set(key, []);
      movementsByItem.get(key).push({ qty, warehouse, date: new Date(date) });
    };

    for (const pr of allPurchaseReceives) {
      for (const it of (pr.items || [])) {
        const key = resolveItemKey(it.itemId, it.itemGroupId, it.itemSku || it.sku, it.itemName);
        addMovement(key, parseFloat(it.receivedQuantity || it.quantity || it.received) || 0, pr.toWarehouse, pr.createdAt);
      }
    }
    for (const to of allTransferOrders) {
      for (const it of (to.items || [])) {
        const key = resolveItemKey(it.itemId, it.itemGroupId, it.itemSku, it.itemName);
        const qty = parseFloat(it.quantity) || 0;
        addMovement(key, -qty, to.sourceWarehouse, to.createdAt);
        if (to.status === 'transferred') addMovement(key, qty, to.destinationWarehouse, to.createdAt);
      }
    }
    for (const si of allSalesInvoices) {
      // Return, refund and cancel invoices put stock back, as they do when saved
      const putsStockBack = ['return', 'refund', 'cancel'].includes((si.category || '').toLowerCase().trim());
      const warehouseName = si.warehouse || si.branch || 'Warehouse';
      for (const line of (si.lineItems || [])) {
        const key = resolveItemKey(
          line.itemData?._id || line.itemId,
          line.itemData?.itemGroupId || line.itemGroupId,
          line.itemData?.sku || line.itemSku,
          line.itemData?.itemName || line.item
        );
        const qty = parseFloat(line.quantity) || 0;
        addMovement(key, putsStockBack ? qty : -qty, warehouseName, si.createdAt);
      }
    }
    for (const adj of allAdjustments) {
      const warehouseName = adj.warehouse || adj.branch || 'Warehouse';
      for (const it of (adj.items || [])) {
        const key = resolveItemKey(it.itemId, it.itemGroupId, it.itemSku, it.itemName);
        addMovement(key, parseFloat(it.quantityAdjusted) || 0, warehouseName, adj.createdAt);
      }
    }
    for (const bill of allBills) {
      const warehouseName = bill.warehouse || bill.branch || 'Warehouse';
      for (const it of (bill.items || [])) {
        const key = resolveItemKey(it.itemId, it.itemGroupId, it.itemSku, it.itemName);
        addMovement(key, parseFloat(it.quantity) || 0, warehouseName, bill.createdAt);
      }
    }
    for (const vc of allVendorCredits) {
      const warehouseName = vc.warehouse || 'Warehouse';
      for (const it of (vc.items || [])) {
        const key = resolveItemKey(it.itemId, it.itemGroupId, it.itemSku, it.itemName);
        addMovement(key, -(parseFloat(it.quantity) || 0), warehouseName, vc.createdAt);
      }
    }
    // ──────────────────────────────────────────────────────────────────────

    // Calculate stock on hand for each item (pure in-memory, no more DB calls)
    const stockOnHandData = [];
    let totalStockOnHand = 0;
    let totalStockValue = 0;
    let totalStockIn = 0;
    let totalStockOut = 0;
    let totalOpeningStock = 0;

    for (const item of items) {
      const itemId = item._id?.toString();

      // Determine which warehouse stocks to process
      let warehouseStocksToProcess = item.warehouseStocks || [];
      if (warehouse && warehouse !== "All Stores") {
        warehouseStocksToProcess = warehouseStocksToProcess.filter(ws => ws?.warehouse && warehouseMatches(ws.warehouse));
      } else if (!isMainAdmin && locCode && locCode !== '858' && locCode !== '103') {
        warehouseStocksToProcess = warehouseStocksToProcess.filter(ws => ws?.warehouse && warehouseMatches(ws.warehouse));
      }
      
      for (const warehouseStock of warehouseStocksToProcess) {
        const warehouseName = normalizeWarehouseName(warehouseStock.warehouse);
        const wsVariations = getWarehouseNameVariations(warehouseName);
        const wsMatch = (wh) => wh && (wsVariations.includes(wh) || wsVariations.includes(normalizeWarehouseName(wh)) || normalizeWarehouseName(wh) === warehouseName);

        // Same live figure the Inventory Summary reads
        const liveStock = parseFloat(warehouseStock.stockOnHand) || parseFloat(warehouseStock.stock) || 0;

        const moves = (movementsByItem.get(itemId) || []).filter(m => wsMatch(m.warehouse));
        // Stock entered when the item was created counts as stock in on that date
        const originalOpeningStock = parseFloat(warehouseStock.openingStock) || 0;
        const itemCreationDate = new Date(item.createdAt || '2020-01-01');
        if (originalOpeningStock > 0 && itemCreationDate >= startDateObj) {
          moves.push({ qty: originalOpeningStock, date: itemCreationDate });
        }

        let movedAfterEnd = 0;
        let stockIn = 0;
        let stockOut = 0;
        for (const m of moves) {
          if (m.date > endDateObj) movedAfterEnd += m.qty;
          else if (m.qty > 0) stockIn += m.qty;
          else stockOut -= m.qty;
        }

        // Not floored at 0: negative stock (sold more than was recorded as
        // there) shows here as it does in the Inventory Summary
        const closingStock = liveStock - movedAfterEnd;
        const openingStock = closingStock - stockIn + stockOut;
        const itemCost = parseFloat(item.costPrice) || 0;
        const itemSelling = parseFloat(item.sellingPrice) || 0;
        const isStoreLevel = !isAdmin && !isMainAdmin;
        const unitPrice = isStoreLevel ? (itemSelling || itemCost) : itemCost;
        const stockValue = closingStock * unitPrice;

        const hasWarehouseEntry = warehouseStocksToProcess.length > 0;
        const shouldInclude = closingStock > 0 || stockIn > 0 || stockOut > 0 || openingStock > 0 || hasWarehouseEntry;

        if (shouldInclude) {
          stockOnHandData.push({
            itemId: item._id,
            itemName: item.itemName || item.name,
            sku: item.sku,
            category: item.category,
            warehouse: warehouseName,
            openingStock,
            stockIn,
            stockOut,
            closingStock,
            costPrice: isStoreLevel ? undefined : itemCost,
            sellingPrice: itemSelling,
            stockValue: Math.max(0, stockValue),
            itemGroupId: item.itemGroupId || null,
            itemGroupName: item.itemGroupName || null,
            isFromGroup: item.isFromGroup || false
          });
          totalStockOnHand += closingStock;
          totalStockValue += Math.max(0, stockValue);
          totalStockIn += stockIn;
          totalStockOut += stockOut;
          totalOpeningStock += openingStock;
        }
      }
    }
    
    // Sort by warehouse, then by item name
    stockOnHandData.sort((a, b) => {
      if (a.warehouse !== b.warehouse) {
        return a.warehouse.localeCompare(b.warehouse);
      }
      return (a.itemName || '').localeCompare(b.itemName || '');
    });
    
    // Group by warehouse for summary
    const warehouseSummary = {};
    stockOnHandData.forEach(item => {
      if (!warehouseSummary[item.warehouse]) {
        warehouseSummary[item.warehouse] = {
          warehouse: item.warehouse,
          totalItems: 0,
          totalStock: 0,
          totalValue: 0
        };
      }
      
      warehouseSummary[item.warehouse].totalItems += 1;
      warehouseSummary[item.warehouse].totalStock += item.closingStock;
      warehouseSummary[item.warehouse].totalValue += item.stockValue;
    });
    
    const warehouseReport = Object.values(warehouseSummary).sort((a, b) => b.totalValue - a.totalValue);
    
    console.log("📊 Stock On Hand Report Generated:", {
      totalItems: stockOnHandData.length,
      totalWarehouses: warehouseReport.length,
      grandTotalStock: totalStockOnHand,
      grandTotalValue: totalStockValue,
      period: displayPeriod,
      itemsProcessed: items.length,
      itemsIncluded: stockOnHandData.length
    });
    
    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalItems: stockOnHandData.length,
          totalOpeningStock,
          totalStockIn,
          totalStockOut,
          totalClosingStock: totalStockOnHand,
          totalStockValue,
          totalWarehouses: warehouseReport.length,
          period: displayPeriod
        },
        warehouseReport,
        itemDetails: stockOnHandData
      }
    });
    
  } catch (error) {
    console.error("❌ Get stock on hand report error:", error);
    res.status(500).json({ 
      success: false,
      message: "Server error", 
      error: error.message 
    });
  }
};

// Sales invoices plus the entries made on the Income page, for a date range.
// storeLocCodes: comma-separated locCodes to report on (empty = all stores, main admin only)
export const getInvoicesAndIncomeReport = async (req, res) => {
  try {
    const { userId, locCode, warehouse, allowedLocCodes, storeLocCodes, startDate, endDate } = req.query;

    const from = new Date(startDate);
    const to = new Date(endDate);
    if (!startDate || !endDate || isNaN(from) || isNaN(to)) {
      return res.status(400).json({ success: false, message: "Valid startDate and endDate are required" });
    }
    from.setUTCHours(0, 0, 0, 0);
    to.setUTCHours(23, 59, 59, 999);

    const isMainAdmin =
      (userId || "").toLowerCase() === "officebrynex@gmail.com" || ["858", "103"].includes(locCode);
    const split = (value) => (value || "").split(",").map(s => s.trim()).filter(Boolean);
    const requestedCodes = split(storeLocCodes);
    const clusterLabels = split(allowedLocCodes);

    // null = every store
    let codes;
    if (isMainAdmin || clusterLabels.length > 0) {
      codes = requestedCodes.length > 0 ? requestedCodes : isMainAdmin ? null : [];
    } else {
      codes = locCode ? [locCode] : [];
    }

    const invoiceQuery = { invoiceDate: { $gte: from, $lte: to } };
    // Invoices save their own transaction, usually also with type "income".
    // Those carry a customer name; Income page entries never do.
    const incomeQuery = {
      date: { $gte: from, $lte: to },
      type: /^income$/i,
      customerName: { $in: ["", null] },
      invoiceNo: { $not: /^(INV|RTN|RET)-/i }
    };

    if (codes) {
      // Old invoices may have no locCode, only a branch / warehouse name
      const labels = warehouse && warehouse !== "All Stores" ? [warehouse] : clusterLabels;
      const names = labels.flatMap(label =>
        // Production / Office are mapped to Warehouse for stock; don't show them its invoices
        normalizeWarehouseName(label) === "Warehouse" && label.toLowerCase() !== "warehouse"
          ? [label]
          : getWarehouseNameVariations(label)
      );
      invoiceQuery.$or = [
        { locCode: { $in: codes } },
        { locCode: { $in: ["", null] }, branch: { $in: names } },
        { locCode: { $in: ["", null] }, warehouse: { $in: names } }
      ];
      incomeQuery.locCode = { $in: codes };
    }

    const [invoiceDocs, incomeDocs] = await Promise.all([
      SalesInvoice.find(invoiceQuery).select("-lineItems.itemData").sort({ invoiceDate: -1, createdAt: -1 }).lean(),
      Transaction.find(incomeQuery).select("-attachment").sort({ date: -1, createdAt: -1 }).lean()
    ]);

    const invoices = invoiceDocs.map(inv => {
      const lineItems = inv.lineItems || [];
      const splitText = Object.entries(inv.splitPaymentAmounts || {})
        .filter(([, value]) => Number(value))
        .map(([method, value]) => `${method.toUpperCase()} ${value}`)
        .join(", ");
      return {
        id: inv._id,
        invoiceNumber: inv.invoiceNumber,
        date: inv.invoiceDate,
        customer: inv.customer,
        locCode: inv.locCode || "",
        branch: inv.branch || inv.warehouse || "",
        category: inv.subCategory || inv.category || "",
        items: lineItems.map(li => `${li.item || li.itemSku || "Item"}${li.size ? ` (${li.size})` : ""} x ${li.quantity || 0}`),
        quantity: lineItems.reduce((sum, li) => sum + (Number(li.quantity) || 0), 0),
        paymentMethod: inv.isSplitPayment ? `Split${splitText ? ` (${splitText})` : ""}` : inv.paymentMethod || "",
        discount: Number(inv.discountAmount) || 0,
        total: Number(inv.finalTotal) || 0
      };
    });

    const incomeEntries = incomeDocs.map(tx => ({
      id: tx._id,
      invoiceNumber: tx.invoiceNo,
      date: tx.date,
      locCode: tx.locCode,
      category: tx.category,
      remark: tx.remark || "",
      quantity: tx.quantity || "",
      paymentMethod: tx.paymentMethod,
      cash: Number(tx.cash) || 0,
      bank: Number(tx.bank) || 0,
      upi: Number(tx.upi) || 0,
      amount: Number(tx.amount) || 0
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          invoiceCount: invoices.length,
          invoiceTotal: invoices.reduce((sum, i) => sum + i.total, 0),
          incomeCount: incomeEntries.length,
          incomeTotal: incomeEntries.reduce((sum, i) => sum + i.amount, 0)
        },
        invoices,
        incomeEntries
      }
    });
  } catch (error) {
    console.error("Get invoices and income report error:", error);
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};
