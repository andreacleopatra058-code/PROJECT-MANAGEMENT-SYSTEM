/** Brand tokens shared by Ant Design ConfigProvider across the app. */
export const BRAND = {
  maroon: '#962c30',
  maroonDark: '#7a2326',
  gold: '#ffc20a',
  green: '#068737',
  amber: '#d97706',
  blue: '#2563eb',
  red: '#dc2626',
};

export const antdTheme = {
  token: {
    colorPrimary: BRAND.maroon,
    colorSuccess: BRAND.green,
    colorWarning: BRAND.gold,
    colorError: BRAND.red,
    colorInfo: BRAND.blue,
    borderRadius: 6,
    fontFamily: 'Kumbh Sans, ui-sans-serif, system-ui, sans-serif',
  },
  components: {
    Button: {
      primaryShadow: 'none',
    },
    Tabs: {
      cardBg: '#ffffff',
      itemSelectedColor: BRAND.maroon,
      itemHoverColor: BRAND.maroonDark,
      inkBarColor: 'transparent',
    },
    Table: {
      headerBg: BRAND.maroon,
      headerColor: '#ffffff',
      headerSplitColor: 'transparent',
    },
    Pagination: {
      colorPrimary: BRAND.maroon,
    },
  },
};

export default antdTheme;
