import React, { useState, useMemo } from "react";
import {
  Box,
  TextField,
  Button,
  Typography,
  Paper,
  CssBaseline,
  createTheme,
  ThemeProvider,
  Alert,
  AppBar,
  Toolbar,
  Container,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Divider,
  Tooltip,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
// Note: Ensure you run 'npm install @mui/icons-material'
import TableChartIcon from "@mui/icons-material/TableChart";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CloseIcon from "@mui/icons-material/Close";

/**
 * Robust SQL Parser
 * Handles standard MySQL CLI output including separator lines
 */
function parseSqlOutput(rawText) {
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    // Filter out empty lines and the decorative "+---+" separator lines
    .filter((line) => line.startsWith("|") && !line.includes("+-"));

  if (lines.length < 2) {
    return {
      error: "Please paste a valid MySQL CLI table (starting with '|').",
    };
  }

  // First valid line after filtering should be our headers
  const headers = lines[0]
    .split("|")
    .map((h) => h.trim())
    .filter(Boolean);

  if (!headers.length) {
    return { error: "Unable to extract headers from the first line." };
  }

  const columns = headers.map((header) => ({
    field: header,
    headerName: header.toUpperCase(),
    flex: 1,
    minWidth: 150,
    renderCell: (params) => (
      <Typography sx={{ fontSize: "0.85rem", fontFamily: "inherit" }}>
        {params.value}
      </Typography>
    ),
  }));

  const rows = lines.slice(1).map((line, index) => {
    const values = line
      .split("|")
      .map((v) => v.trim())
      .filter(Boolean);

    // If a row has a different count than headers, it's likely a malformed line
    if (values.length < headers.length) return null;

    const rowObj = { id: index };
    headers.forEach((header, i) => {
      rowObj[header] = values[i] || "NULL";
    });
    return rowObj;
  });

  const validRows = rows.filter(Boolean);

  if (!validRows.length) {
    return { error: "No valid data rows found." };
  }

  // Check if rows exceed the limit
  if (validRows.length > 20000) {
    return {
      error: `Too many rows detected (${validRows.length.toLocaleString()} rows). Maximum allowed is 20,000 rows. Please filter your SQL query to reduce the result set.`,
    };
  }

  return { columns, rows: validRows };
}

/**
 * Export visible columns to Excel
 * @param {Array} rows - Table data rows
 * @param {Array} visibleColumns - Currently visible column fields
 * @param {Array} allColumns - All column definitions
 */
function exportToExcel(rows, visibleColumns, allColumns) {
  if (rows.length === 0) return;

  // Filter columns to only include visible ones
  const columnsToExport = allColumns.filter((col) =>
    visibleColumns.includes(col.field),
  );

  // Create CSV content
  const headers = columnsToExport.map((col) => col.headerName).join(",");
  const csvRows = rows.map((row) =>
    columnsToExport
      .map((col) => {
        const value = row[col.field] || "";
        // Escape quotes and wrap in quotes if contains comma
        const escapedValue = String(value).replace(/"/g, '""');
        return escapedValue.includes(",") ? `"${escapedValue}"` : escapedValue;
      })
      .join(","),
  );

  const csvContent = [headers, ...csvRows].join("\n");

  // Create blob and download
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);

  link.setAttribute("href", url);
  link.setAttribute("download", `sql_export_${Date.now()}.csv`);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#0f172a" }, // Professional Slate/Navy
    background: { default: "#f1f5f9", paper: "#ffffff" },
    text: { primary: "#1e293b", secondary: "#64748b" },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"Inter", "system-ui", "-apple-system", "sans-serif"',
    h6: { fontWeight: 700, letterSpacing: "-0.02em" },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 600, borderRadius: 6 },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { border: "1px solid #e2e8f0", boxShadow: "none" },
      },
    },
  },
});

export default function App() {
  const [inputText, setInputText] = useState("");
  const [tableData, setTableData] = useState({ columns: [], rows: [] });
  const [error, setError] = useState("");
  const [columnVisibilityModel, setColumnVisibilityModel] = useState({});
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);

  const handleGenerate = () => {
    setError("");
    const parsed = parseSqlOutput(inputText);

    if (parsed.error) {
      setTableData({ columns: [], rows: [] });
      setError(parsed.error);
      return;
    }

    setTableData(parsed);
    // Reset column visibility when new data is loaded
    setColumnVisibilityModel({});
  };

  const handleExport = () => {
    // Get visible column fields
    const visibleColumns = tableData.columns
      .map((col) => col.field)
      .filter((field) => columnVisibilityModel[field] !== false);

    exportToExcel(tableData.rows, visibleColumns, tableData.columns);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          bgcolor: "background.default",
        }}
      >
        {/* Navigation / Header */}
        <AppBar
          position="static"
          color="inherit"
          sx={{
            borderBottom: "1px solid",
            borderColor: "divider",
            bgcolor: "white",
          }}
        >
          <Toolbar sx={{ justifyContent: "space-between", minHeight: "64px" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <TableChartIcon sx={{ color: "primary.main" }} />
              <Typography variant="h6" color="textPrimary">
                GridLab - Visualize SQL Results as Interactive Grids
              </Typography>
              <Tooltip title="About this tool" arrow placement="bottom">
                <IconButton
                  onClick={() => setInfoDialogOpen(true)}
                  size="small"
                  sx={{
                    ml: 0.5,
                    color: "text.secondary",
                    "&:hover": {
                      color: "primary.main",
                      backgroundColor: "rgba(15, 23, 42, 0.04)",
                    },
                  }}
                >
                  <InfoOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <Button
                variant="outlined"
                startIcon={<FileDownloadIcon />}
                onClick={handleExport}
                disabled={tableData.rows.length === 0}
                disableElevation
              >
                Export to Excel
              </Button>
              <Button
                variant="contained"
                startIcon={<PlayArrowIcon />}
                onClick={handleGenerate}
                disabled={!inputText.trim()}
                disableElevation
              >
                Generate Table
              </Button>
            </Box>
          </Toolbar>
        </AppBar>

        <Container
          maxWidth="xl"
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            py: 4,
            gap: 3,
            overflow: "hidden",
          }}
        >
          {/* Input Section */}
          <Paper sx={{ p: 0, overflow: "hidden" }}>
            <Box
              sx={{
                px: 2,
                py: 1,
                bgcolor: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  color: "text.secondary",
                  textTransform: "uppercase",
                }}
              >
                Paste MySQL CLI Output Below
              </Typography>
            </Box>
            <TextField
              multiline
              rows={5}
              fullWidth
              variant="standard"
              placeholder="| id | status |&#10;| 1  | active |"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              InputProps={{
                disableUnderline: true,
                sx: {
                  p: 2,
                  fontFamily: "'Fira Code', 'Roboto Mono', monospace",
                  fontSize: "0.85rem",
                  lineHeight: 1.6,
                },
              }}
            />
          </Paper>

          {error && (
            <Alert severity="error" variant="outlined" sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          {/* Table Result Section */}
          <Paper
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {tableData.rows.length > 0 ? (
              <DataGrid
                rows={tableData.rows}
                columns={tableData.columns}
                pageSizeOptions={[10, 25, 50]}
                initialState={{
                  pagination: { paginationModel: { pageSize: 25 } },
                }}
                columnVisibilityModel={columnVisibilityModel}
                onColumnVisibilityModelChange={(newModel) =>
                  setColumnVisibilityModel(newModel)
                }
                disableRowSelectionOnClick
                density="comfortable"
                sx={{
                  border: "none",
                  "& .MuiDataGrid-columnHeaders": {
                    backgroundColor: "#f8fafc",
                    borderBottom: "2px solid #e2e8f0",
                    color: "text.primary",
                    fontWeight: 700,
                  },
                  "& .MuiDataGrid-cell": {
                    borderBottom: "1px solid #f1f5f9",
                  },
                  "& .MuiDataGrid-footerContainer": {
                    borderTop: "1px solid #e2e8f0",
                  },
                }}
              />
            ) : (
              <Box
                sx={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  color: "text.secondary",
                  py: 10,
                }}
              >
                <TableChartIcon sx={{ fontSize: 64, mb: 2, opacity: 0.2 }} />
                <Typography variant="body1">
                  No data to display. Paste your SQL output above and click
                  Generate.
                </Typography>
              </Box>
            )}
          </Paper>
        </Container>

        {/* Info Dialog */}
        <Dialog
          open={infoDialogOpen}
          onClose={() => setInfoDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle sx={{ pb: 1 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                About GridLab
              </Typography>
              <IconButton
                onClick={() => setInfoDialogOpen(false)}
                size="small"
                sx={{ color: "text.secondary" }}
              >
                <CloseIcon />
              </IconButton>
            </Box>
          </DialogTitle>
          <Divider />
          <DialogContent sx={{ pt: 3 }}>
            <Typography variant="body1" sx={{ mb: 2, color: "text.primary" }}>
              Transform your MySQL CLI output into interactive, exportable
              tables with ease.
            </Typography>

            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, mb: 1.5, color: "text.primary" }}
            >
              How to Use:
            </Typography>

            <List sx={{ py: 0 }}>
              <ListItem sx={{ px: 0, py: 1 }}>
                <ListItemText
                  primary="1. Copy MySQL Output"
                  secondary="Copy the raw table output from your MySQL CLI (starting with | characters)"
                  primaryTypographyProps={{
                    fontWeight: 500,
                    fontSize: "0.9375rem",
                  }}
                  secondaryTypographyProps={{
                    fontSize: "0.875rem",
                    color: "text.secondary",
                  }}
                />
              </ListItem>

              <ListItem sx={{ px: 0, py: 1 }}>
                <ListItemText
                  primary="2. Paste & Generate"
                  secondary="Paste the output in the text area and click 'Generate Table'"
                  primaryTypographyProps={{
                    fontWeight: 500,
                    fontSize: "0.9375rem",
                  }}
                  secondaryTypographyProps={{
                    fontSize: "0.875rem",
                    color: "text.secondary",
                  }}
                />
              </ListItem>

              <ListItem sx={{ px: 0, py: 1 }}>
                <ListItemText
                  primary="3. Customize View"
                  secondary="Hide/show columns using the column menu (⋮ icon in headers)"
                  primaryTypographyProps={{
                    fontWeight: 500,
                    fontSize: "0.9375rem",
                  }}
                  secondaryTypographyProps={{
                    fontSize: "0.875rem",
                    color: "text.secondary",
                  }}
                />
              </ListItem>

              <ListItem sx={{ px: 0, py: 1 }}>
                <ListItemText
                  primary="4. Export to Excel"
                  secondary="Download only the visible columns as a CSV file (opens in Excel)"
                  primaryTypographyProps={{
                    fontWeight: 500,
                    fontSize: "0.9375rem",
                  }}
                  secondaryTypographyProps={{
                    fontSize: "0.875rem",
                    color: "text.secondary",
                  }}
                />
              </ListItem>
            </List>

            <Box
              sx={{
                mt: 2,
                p: 2,
                backgroundColor: "#f8fafc",
                borderRadius: 1,
                border: "1px solid #e2e8f0",
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 700,
                  color: "text.secondary",
                  textTransform: "uppercase",
                  display: "block",
                  mb: 0.5,
                }}
              >
                Limitations
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                • Maximum 20,000 rows per table
                <br />• Supports standard MySQL CLI table format only
              </Typography>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>
    </ThemeProvider>
  );
}
