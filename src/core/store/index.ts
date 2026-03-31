/** Redux store for Chrome DevTools extension state. */
import { createStore } from 'redux';

/** Application state shape. */
interface AppState {
  rangeSelections: unknown[];
  skill: string[];
  fd?: string;
  routeId?: string;
}

const initialState: AppState = {
  rangeSelections: [],
  skill: ['ps', 'ts'],
};

/** Root reducer handling range selections and route info. */
const rootReducer = (state: AppState = initialState, action: any): AppState => {
  switch (action.type) {
    case 'SET_RANGE_SELECTIONS':
      return { ...state, rangeSelections: action.rangeSelections };
    case 'SET_FD_AND_ROUTE_ID':
      return { ...state, fd: action.fd, routeId: action.routeId };
    default:
      return state;
  }
};

const store = createStore(rootReducer);
export default store;
