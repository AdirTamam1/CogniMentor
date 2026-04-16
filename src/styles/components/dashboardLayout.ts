/**
 * DashboardLayout component styles - migrated from DashboardLayout.tsx
 */
import { StyleSheet } from 'react-native';

export const dashboardLayoutStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    height: 72,
    backgroundColor: '#4FC3D7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  brandLogoWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
    padding: 2,
    overflow: 'hidden',
  },
  brandLogo: {
    width: 40,
    height: 40,
    backgroundColor: '#fff',
    borderRadius: 20,
  },
  brandName: {
    fontWeight: '700',
    color: '#ffffff',
    fontSize: 16,
    marginLeft: 8,
  },
  homeButton: {
    marginLeft: 8,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0F2F1',
    borderRadius: 10,
    zIndex: 3,
    elevation: 3,
  },
  headerTitleWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  homeIcon: {
    fontSize: 18,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exitButton: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 0,
    marginLeft: 10,
  },
  exitIconImage: {
    width: 26,
    height: 26,
    marginLeft: 6,
  },
  exitText: {
    marginTop: 2,
    marginRight: 0,
    marginLeft: 6,
    color: '#1f2937',
    fontWeight: '700',
    fontSize: 12,
  },
  userName: {
    fontWeight: '700',
    fontSize: 14,
    marginRight: 6,
    color: '#ffffff',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    marginLeft: 8,
  },
  backButtonIcon: {
    width: 24,
    height: 24,
  },
  roleSymbolWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  roleSymbol: {
    fontSize: 18,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fff',
  },
  body: {
    flex: 1,
    flexDirection: 'row-reverse',
  },
  sidebar: {
    width: 120,
    backgroundColor: '#4FC3D7',
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  navList: {
    flex: 1,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navItem: {
    width: 110,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  navItemCompactSpacing: {
    marginTop: -4,
  },
  navItemActive: {
    borderWidth: 2,
    borderColor: '#B2EBF2',
  },
  navIcon: {
    fontSize: 28,
  },
  navIconImageLarge: {
    width: 44,
    height: 44,
    marginBottom: 4,
  },
  logoutIconImage: {
    width: 36,
    height: 36,
    marginBottom: 2,
  },
  navButton: {
    width: '100%',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
  },
  logoutItem: {
    marginTop: 'auto',
    marginBottom: 4,
  },
  content: {
    flex: 1,
    backgroundColor: '#fff',
  },
});

export const appHeaderStyles = dashboardLayoutStyles;
