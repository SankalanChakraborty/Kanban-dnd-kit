import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { getAllUser, getCurrentUser } from "../../api/user";
import type {
  GetAllUserRes,
  User,
  UserState,
  UserThunkError,
} from "../../interface";

export const fetchCurrentUser = createAsyncThunk<User>(
  "user/fetchCurrentUser",
  async () => {
    const response = await getCurrentUser();
    return response.user;
  },
);

export const fetchAllUsers = createAsyncThunk<
  GetAllUserRes, // fulfilled payload
  void, // thunk arg
  { rejectValue: UserThunkError } // rejected payload
>("user/getAllUser", async (_, { rejectWithValue }) => {
  try {
    const response = await getAllUser();

    if (response.status !== "success") {
      return rejectWithValue({
        code: "API_ERROR",
        message:
          (response as { message?: string }).message ?? "Failed to fetch users",
      });
    }

    return response;
  } catch (err) {
    return rejectWithValue({
      code: "FETCH_ERROR",
      message:
        err instanceof Error
          ? err.message
          : "Unknown error while fetching users",
    });
  }
});

const initialState: UserState = {
  status: "idle",
  isAuthenticated: false,
  currentUser: null,
  allUsers: [],
  allUsersStatus: "idle",
  allUsersError: null,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    clearUser: () => initialState,
    setUser: (state, action) => {
      state.currentUser = action.payload;
      state.status = "succeeded";
      state.isAuthenticated = true;
    },
    setLastActiveWorkspace(state, action) {
      if (state.currentUser)
        state.currentUser.lastActiveWorkspaceId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchCurrentUser.pending, (state) => {
      state.status = "pending";
    });
    builder.addCase(fetchCurrentUser.fulfilled, (state, action) => {
      state.status = "succeeded";
      state.isAuthenticated = true;
      state.currentUser = action.payload;
    });
    builder.addCase(fetchCurrentUser.rejected, (state) => {
      state.status = "failed";
      state.isAuthenticated = false;
      state.currentUser = null;
    });
    builder.addCase(fetchAllUsers.pending, (state) => {
      state.allUsersStatus = "pending";
      state.allUsersError = null;
    });
    builder.addCase(fetchAllUsers.fulfilled, (state, action) => {
      state.status = "succeeded";

      state.allUsers = action.payload.users;
    });
    builder.addCase(fetchAllUsers.rejected, (state, action) => {
      state.status = "failed";
      state.allUsersError = action.payload ?? {
        message: action.error.message ?? "Unknown error",
      };
    });
  },
});

export default userSlice.reducer;
export const { clearUser, setUser, setLastActiveWorkspace } = userSlice.actions;
