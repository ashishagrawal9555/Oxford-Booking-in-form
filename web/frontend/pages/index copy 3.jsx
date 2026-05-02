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

  const handleSearchChange = (value) => {
    setSearchValue(value);
    if (value.length > 1) setOpen(true);
  };

  const handleSelection = useCallback((resources) => {
    let items = [];

    resources.selection.forEach((product) => {
      product.variants.forEach((variant) => {
        items.push({
          id: variant.id,
          productTitle: product.title,
          variantTitle: variant.title,
          sku: variant.sku,
          cost: parseFloat(variant.price) * 0.6,
          sale: parseFloat(variant.price),
          quantity: 1,
        });
      });
    });

    setLineItems((prev) => {
      const newItems = items.filter(
        (newItem) => !prev.some((p) => p.id === newItem.id)
      );
      return [...prev, ...newItems];
    });

    setOpen(false);
    setSearchValue("");
  }, []);

  const updateQty = (id, qty) => {
    const value = qty === "" ? 1 : Number(qty);
  
    setLineItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: value } : item
      )
    );
  };

  const removeItem = (id) => {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const getMargin = (cost, sale) => {
    if (!sale) return 0;
    return (((sale - cost) / sale) * 100).toFixed(1);
  };

  const handleSubmit = () => {
    if (!invoiceNumber.trim()) {
      setError("Invoice number is required");
      return;
    }
  
    console.log("Submit success");
  };

  return (
    <Page
      title="Stock Booking"
      subtitle="Receive inventory and sync to Shopify"
      primaryAction={{
        content: "Finish & Add to Inventory",
        onAction: handleSubmit,
      }}
    >
      <Layout>

        {/* 🔹 Invoice Specification */}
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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                width: "100%",
              }}
            >
              {/* Full width search */}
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

              {/* Right side button */}
              <Button onClick={() => setOpen(true)}>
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
                    {/* Product */}
                    <div style={{ flex: 3 }}>
                      <Text fontWeight="bold">{item.productTitle}</Text>
                      <div>
                        <Badge>{item.variantTitle}</Badge>{" "}
                        <span style={{ color: "#6d7175" }}>{item.sku}</span>
                      </div>
                    </div>

                    {/* Quantity */}
                    <div style={{ flex: 1 }}>
                      <TextField
                        type="number"
                        value={String(item.quantity)}
                        onChange={(val) => updateQty(item.id, val)}
                      />
                    </div>

                    {/* Cost */}
                    <div style={{ flex: 1 }}>
                      <TextField
                        type="number"
                        value={String(item.cost)}
                        disabled
                      />
                    </div>

                    {/* Sale */}
                    <div style={{ flex: 1 }}>
                      <TextField
                        type="number"
                        value={String(item.sale)}
                        disabled
                      />
                    </div>

                    {/* Margin */}
                    <div style={{ flex: 1, color: "green" }}>
                      {getMargin(item.cost, item.sale)}%
                    </div>

                    {/* Actions */}
                    <div style={{ flex: 1 }}>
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