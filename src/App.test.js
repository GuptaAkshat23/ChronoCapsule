import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  createUserWithEmailAndPassword, onAuthStateChanged,
  reauthenticateWithCredential, sendEmailVerification, signInWithEmailAndPassword,
} from "firebase/auth";
import { getDoc, getDocs, onSnapshot, runTransaction } from "firebase/firestore";
import { auth } from "./firebase";
import App from "./App";

jest.mock("./firebase", () => ({ auth: { currentUser: null }, db: {}, googleProvider: {} }));
jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  EmailAuthProvider: { credential: () => ({}) },
  GoogleAuthProvider: class {},
  onAuthStateChanged: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  reauthenticateWithPopup: jest.fn(),
  sendEmailVerification: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signInWithPopup: jest.fn(),
  signOut: jest.fn(),
  updatePassword: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  collection: (db, name) => name,
  doc: (db, ...path) => path.join("/"),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  query: (...parts) => parts,
  runTransaction: jest.fn(),
  Timestamp: { now: jest.fn(), fromDate: (d) => d },
  where: (...parts) => parts,
  writeBatch: jest.fn(),
}));

const ada = {
  uid: "u1", email: "ada@example.com", emailVerified: true, providerData: [{ providerId: "password" }],
  getIdToken: async () => "token", getIdTokenResult: async () => ({ claims: { email_verified: true } }),
  reload: async () => {},
};
const DAY = 24 * 60 * 60 * 1000;
const snapshot = (data) => ({ exists: () => Boolean(data), id: "c1", data: () => data });
const capsule = (openDate) => ({
  creatorId: "u1", title: "Summer", openDate, createdAt: new Date(), mediaCount: 1,
});
const content = {
  message: "secret words",
  mediaUrls: ["https://res.cloudinary.com/demo/image/upload/v1/a.jpg"],
};

let documents;
let saved; // what a transaction wrote
let changeUser;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  documents = {};
  auth.currentUser = null;
  onAuthStateChanged.mockImplementation((_, listener) => {
    changeUser = async (user) => { auth.currentUser = user; await listener(user); };
    return () => {};
  });
  getDoc.mockImplementation(async (path) => snapshot(documents[path]));
  getDocs.mockResolvedValue({ empty: true, docs: [] });
  sendEmailVerification.mockResolvedValue();
  saved = {};
  runTransaction.mockImplementation((_, run) => run({
    get: async (path) => snapshot(documents[path]),
    set: (path, data) => { saved[path] = data; },
  }));
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true }) }));
  onSnapshot.mockImplementation((_, next) => { next({ docs: [] }); return () => {}; });
});

async function open(path, user = null) {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  await act(() => changeUser(user));
}

function signIn() {
  documents["users/u1"] = { username: "ada" };
  return ada;
}

async function signUp() {
  await open("/auth");
  createUserWithEmailAndPassword.mockImplementation(async () => { await changeUser(ada); return { user: ada }; });
  userEvent.click(screen.getAllByRole("button", { name: "Create Account" })[0]);
  userEvent.type(screen.getByLabelText("Username"), "ada");
  userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
  userEvent.type(screen.getByLabelText("Password"), "secret1");
  userEvent.click(screen.getAllByRole("button", { name: "Create Account" })[1]);
}

const showOnDashboard = (data) => onSnapshot.mockImplementation((_, next) => {
  next({ docs: [{ id: "c1", data: () => data }] });
  return () => {};
});

describe("sealed capsules", () => {
  test("don't open early, and their contents aren't requested", async () => {
    documents["capsules/c1"] = capsule(new Date(Date.now() + DAY));
    documents["capsuleContents/c1"] = content;
    await open("/capsule/c1", signIn());
    expect(await screen.findByText(/still sealed/)).toBeInTheDocument();
    expect(getDoc).not.toHaveBeenCalledWith("capsuleContents/c1");
  });

  test("open once the date has passed", async () => {
    documents["capsules/c1"] = capsule(new Date(Date.now() - DAY));
    documents["capsuleContents/c1"] = content;
    await open("/capsule/c1", signIn());
    expect(await screen.findByText("secret words")).toBeInTheDocument();
  });

  test("open when they were sealed before contents were stored separately", async () => {
    documents["capsules/c1"] = { ...capsule(new Date(Date.now() - DAY)), ...content };
    await open("/capsule/c1", signIn());
    expect(await screen.findByText("secret words")).toBeInTheDocument();
  });

  test("show no previews on the dashboard", async () => {
    documents["capsuleContents/c1"] = content;
    showOnDashboard(capsule(new Date(Date.now() + DAY)));
    await open("/dashboard", signIn());
    expect(await screen.findByText("Summer")).toBeInTheDocument();
    expect(getDoc).not.toHaveBeenCalledWith("capsuleContents/c1");
  });
});

test("deleting a capsule asks the server, which also deletes the files", async () => {
  showOnDashboard(capsule(new Date(Date.now() + DAY)));
  await open("/dashboard", signIn());
  userEvent.click(await screen.findByRole("button", { name: "Delete Summer" }));
  userEvent.click(screen.getByRole("button", { name: "Delete Forever" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(global.fetch).toHaveBeenCalledWith("/api/delete-capsule", expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer token" }),
    body: JSON.stringify({ capsuleId: "c1" }),
  }));
});

describe("an unconfirmed email", () => {
  test("hides shared capsules until it is confirmed", async () => {
    const user = { ...signIn(), emailVerified: false };
    await open("/dashboard", user);
    expect(await screen.findByText(/Confirm that ada@example.com is yours/)).toBeInTheDocument();
    expect(onSnapshot).toHaveBeenCalledTimes(1); // only the user's own capsules

    user.reload = async () => { user.emailVerified = true; };
    userEvent.click(screen.getByRole("button", { name: "I've Confirmed It" }));
    await waitFor(() => expect(onSnapshot).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Confirm that/)).not.toBeInTheDocument();
  });
});

describe("signing in", () => {
  test("a shared link leads to the capsule after sign-in", async () => {
    documents["capsules/c1"] = capsule(new Date(Date.now() - DAY));
    documents["capsuleContents/c1"] = content;
    await open("/capsule/c1");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    await act(() => changeUser(signIn()));
    expect(await screen.findByText("secret words")).toBeInTheDocument();
  });

  test("a wrong password gets a clear message", async () => {
    signInWithEmailAndPassword.mockRejectedValue({ code: "auth/invalid-credential" });
    await open("/auth");
    userEvent.click(screen.getAllByRole("button", { name: "Sign In" })[1]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
  });

  test("sign-up saves the username only once the account exists", async () => {
    expect(runTransaction).not.toHaveBeenCalled();
    await signUp();
    await waitFor(() => expect(saved["users/u1"]).toMatchObject({ username: "ada" }));
    expect(saved["usernames/ada"]).toEqual({ uid: "u1" });
    expect(sendEmailVerification).toHaveBeenCalled();
    expect(await screen.findByText("Your vault is empty")).toBeInTheDocument();
    expect(screen.queryByText("One last thing")).not.toBeInTheDocument();
  });

  test("sign-up with a taken username asks for another", async () => {
    documents["usernames/ada"] = { uid: "someone-else" };
    await signUp();
    expect(await screen.findByText("One last thing")).toBeInTheDocument();
    expect(screen.getByText(/username is taken/)).toBeInTheDocument();
    expect(saved).toEqual({});
  });

  test("a new Google user is asked for a username", async () => {
    await open("/auth");
    await act(() => changeUser({ ...ada, providerData: [{ providerId: "google.com" }] }));
    expect(await screen.findByText("One last thing")).toBeInTheDocument();
  });

  test("a profile that can't be loaded is never replaced", async () => {
    getDoc.mockRejectedValue(new Error("offline"));
    await open("/dashboard", ada);
    expect(await screen.findByText("Your vault is empty")).toBeInTheDocument();
    expect(screen.queryByText("One last thing")).not.toBeInTheDocument();
  });
});

test("the dashboard says so when capsules can't be loaded", async () => {
  onSnapshot.mockImplementation((_, next, onError) => { onError(new Error("denied")); return () => {}; });
  await open("/dashboard", signIn());
  expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't be loaded/);
});

test("a wrong password on account deletion deletes nothing", async () => {
  reauthenticateWithCredential.mockRejectedValue({ code: "auth/invalid-credential" });
  await open("/settings", signIn());
  userEvent.click(screen.getByRole("button", { name: "Delete My Account" }));
  userEvent.type(screen.getByPlaceholderText("DELETE"), "DELETE");
  userEvent.click(screen.getByRole("button", { name: "Confirm Delete Forever" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Nothing was deleted/);
  expect(global.fetch).not.toHaveBeenCalled();
});
