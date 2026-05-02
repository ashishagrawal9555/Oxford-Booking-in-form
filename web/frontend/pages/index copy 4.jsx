import { useState, useCallback } from "react";
import {
  Page,
  Layout,
  Card,
  TextField,
  Button,
  Stack,
  Text,
  Badge,
} from "@shopify/polaris";
import { TitleBar, ResourcePicker } from "@shopify/app-bridge-react";

export default function BookingProductSearch() {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [lineItems, setLineItems] = useState([]);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 🔍 Search
  const handleSearchChange = (value) => {
    setSearchValue(value);
    if (value.length > 1) setOpen(true);
  };

  // 🔥 Fetch cost (safe)
  const fetchVariantCost = async (variantId) => {
    try {
      const res = await fetch("/api/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: `
            query ($id: ID!) {
              productVariant(id: $id) {
                inventoryItem {
                  unitCost {
                    amount
                  }
                }
              }
            }
          `,
          variables: { id: variantId },
        }),
      });

      const data = await res.json();

      return parseFloat(
        data?.data?.productVariant?.inventoryItem?.unitCost?.amount || 0
      );
    } catch (err) {
      console.error("Cost API error:", err);
      return 0;
    }
  };

  // 🧠 Handle selection (optimized)
  const handleSelection = useCallback(async (resources) => {
    try {
      setLoading(true);

      const allVariants = [];

      resources.selection.forEach((product) => {
        product.variants.forEach((variant) => {
          allVariants.push({
            variant,
            productTitle: product.title,
          });
        });
      });

      // ⚡ Parallel calls
      const items = await Promise.all(
        allVariants.map(async ({ variant, productTitle }) => {
          let cost = 0;

          try {
            cost = await fetchVariantCost(variant.id);
          } catch (e) {}

          return {
            id: variant.id,
            productTitle,
            variantTitle: variant.title,
            sku: variant.sku,
            cost,
            sale: parseFloat(variant.price),
            quantity: 1,
          };
        })
      );

      // 🚫 remove duplicates
      setLineItems((prev) => {
        const filtered = items.filter(
          (newItem) => !prev.some((p) => p.id === newItem.id)
        );
        return [...prev, ...filtered];
      });

      setOpen(false);
      setSearchValue("");
    } catch (err) {
      console.error("Selection error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // 🔢 Quantity update
  const updateQty = (id, qty) => {
    const value = qty === "" ? 1 : Math.max(1, Number(qty));

    setLineItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: value } : item
      )
    );
  };

  // ❌ Remove item
  const removeItem = (id) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  // 📊 Margin
  const getMargin = (cost, sale) => {
    if (!sale || sale === 0) return "0.0";
    return (((sale - cost) / sale) * 100).toFixed(1);
  };

  // ✅ Submit
  const handleSubmit = () => {
    if (!invoiceNumber.trim()) {
      setError("Invoice number is required");
      return;
    }

    if (lineItems.length === 0) {
      alert("Please add at least one product");
      return;
    }

    console.log("Submit success", {
      invoiceNumber,
      lineItems,
    });
  };

  return (
    <Page
      title="Stock Booking"
      subtitle="Receive inventory and sync to Shopify"
      primaryAction={{
        content: "Finish & Add to Inventory",
        onAction: handleSubmit,
        loading: loading,
      }}
    >
      <Layout>

        {/* 🔹 Invoice */}
        <Layout.Section>
          <Card title="Invoice Specification" sectioned>
            <Stack distribution="fillEvenly">
              <TextField
                label="Supplier Invoice Number"
                value={invoiceNumber}
                onChange={(val) => {
                  setInvoiceNumber(val);
                  if (val) setError("");
                }}
                placeholder="e.g. INV-2026-00421"
                requiredIndicator
                error={error}
              />
              <TextField
                label="Invoice Date"
                value={new Date().toLocaleString()}
                disabled
              />
            </Stack>
          </Card>
        </Layout.Section>

        {/* 🔹 Product Selection */}
        <Layout.Section>
          <Card title="Product Selection" sectioned>
            <div style={{ display: "flex", gap: "12px" }}>
              <div style={{ flex: 1 }}>
                <TextField
                  value={searchValue}
                  onChange={handleSearchChange}
                  placeholder="Search by SKU or PLU..."
                  autoComplete="off"
                  clearButton
                  onClearButtonClick={() => {
                    setSearchValue("");
                    setOpen(false);
                  }}
                />
              </div>

              <Button loading={loading} onClick={() => setOpen(true)}>
                Browse
              </Button>
            </div>
          </Card>
        </Layout.Section>

        {/* 🔹 Draft Cart */}
        {lineItems.length > 0 && (
          <Layout.Section>
            <Card title={`Draft Cart (${lineItems.length} lines)`}>
              <div style={{ padding: 16 }}>

                {/* Header */}
                <div style={{ display: "flex", fontWeight: 600 }}>
                  <div style={{ flex: 3 }}>Product</div>
                  <div style={{ flex: 1 }}>Quantity</div>
                  <div style={{ flex: 1 }}>Cost</div>
                  <div style={{ flex: 1 }}>Sale</div>
                  <div style={{ flex: 1 }}>Margin</div>
                  <div style={{ flex: 1 }}>Actions</div>
                </div>

                {/* Rows */}
                {lineItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "12px 0",
                      borderTop: "1px solid #eee",
                    }}
                  >
                    <div style={{ flex: 3 }}>
                      <Text fontWeight="bold">{item.productTitle}</Text>
                      <div>
                        <Badge>{item.variantTitle}</Badge>{" "}
                        <span style={{ color: "#6d7175" }}>{item.sku}</span>
                      </div>
                    </div>

                    <div style={{ flex: 1 }}>
                      <TextField
                        type="number"
                        value={String(item.quantity)}
                        onChange={(val) => updateQty(item.id, val)}
                      />
                    </div>

                    <div style={{ flex: 1 }}>
                      {item.cost === null ? "..." : item.cost}
                    </div>

                    <div style={{ flex: 1 }}>
                      {item.sale}
                    </div>

                    <div style={{ flex: 1, color: "green" }}>
                      {getMargin(item.cost, item.sale)}%
                    </div>

                    <div style={{ flex: 1, display: "flex", gap: "8px" }}>
                      <Button size="slim">Confirm</Button>
                      <Button
                        onClick={() => removeItem(item.id)}
                        variant="plain"
                      >
                        ✕
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </Layout.Section>
        )}

      </Layout>

      {/* 🔹 Product Picker */}
      <ResourcePicker
        resourceType="Product"
        open={open}
        onCancel={() => setOpen(false)}
        onSelection={handleSelection}
        showVariants
        allowMultiple
        initialQuery={searchValue}
      />
    </Page>
  );
}