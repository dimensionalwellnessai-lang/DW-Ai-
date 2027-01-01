#!/usr/bin/env bash
# Run on a Mac with Xcode from the repository root. No host or network needed.
set -euo pipefail
{
  echo 'import Foundation'
  sed -n '/^\/\/ DWOrigin begins/,/^\/\/ DWOrigin ends/p' ios/App/App/AppDelegate.swift
  cat <<'SWIFT'
let approved = "https://app.example.org"
let origin = DWOrigin.resolve(requested: approved, trusted: approved)
precondition(origin.address == approved)
precondition(origin.allows(URL(string: approved + "/calendar?day=5")))
precondition(origin.allows(URL(string: approved + ":443/api")))
precondition(!origin.allows(URL(string: approved + ":4430/api")))
precondition(!origin.allows(URL(string: approved + ".example.org")))
precondition(!origin.allows(URL(string: "https://example.org@app.example.org/")))
precondition(!origin.allows(URL(string: "capacitor://localhost")))
precondition(!DWOrigin.device.allows(URL(string: approved)))
precondition(DWOrigin.device.allows(URL(string: "capacitor://localhost/index.html")))
precondition(!DWOrigin.device.allows(URL(string: "capacitor://localhost:5555")))
precondition(DWOrigin.resolve(requested:nil,trusted:nil) == .device)
for value in ["", "http://app.example.org", "http://127.0.0.1", "https://127.0.0.1:24720",
              "https://localhost", "https://[::1]", "https://*.example.org", "https://example..org",
              "https://user@app.example.org", "https://app.example.org/", "https://app.example.org:0",
              "https://app.example.org:99999", "https://app.example.org?x", "https://app.example.org#",
              "https://app.example.org/path", "https://app.example.org.", "https://app.example.org%2fevil"] {
    precondition(DWOrigin.resolve(requested:value,trusted:value) == .device, value)
}
for value in [nil,"https://unknown.example.org",approved + ":9000",approved + ".example.org"] {
    precondition(DWOrigin.resolve(requested:value,trusted:approved) == .device)
    precondition(DWOrigin.resolve(requested:approved,trusted:value) == .device)
}
print("Native production origin policy passed")
SWIFT
} | xcrun swift -
