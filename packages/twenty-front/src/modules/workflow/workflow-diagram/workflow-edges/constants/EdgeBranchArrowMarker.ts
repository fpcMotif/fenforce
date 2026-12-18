type EdgeBranchArrowState = 'Default' | 'Hover' | 'Selected';

export const EDGE_BRANCH_ARROW_MARKER: Record<
  EdgeBranchArrowState,
  { markerEnd: string; zIndex: number }
> = {
  Default: {
    markerEnd: 'edge-branch-arrow-default',
    zIndex: -2,
  },
  Hover: {
    markerEnd: 'edge-branch-arrow-hover',
    zIndex: -1,
  },
  Selected: {
    markerEnd: 'edge-branch-arrow-selected',
    zIndex: 0,
  },
};
