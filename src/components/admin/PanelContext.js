"use client";

import { createContext, useContext } from "react";

// Shared state for the admin panel shell (e.g. the "new messages" badge in the sidebar).
export const PanelContext = createContext({ newCount: 0, refreshCounts: () => {} });
export const usePanel = () => useContext(PanelContext);
