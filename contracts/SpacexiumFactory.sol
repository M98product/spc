// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./AgentVault.sol";

/// @title Spacexium Factory & Agent Registry
/// @notice Deploys AgentVaults and keeps the public registry of every agent.
contract SpacexiumFactory {
    address[] public vaults;
    mapping(address => address[]) private _byOwner;
    mapping(address => bool) public isVault;

    event VaultCreated(address indexed vault, address indexed owner, string name, string symbol);

    function createVault(string calldata name, string calldata symbol, string calldata metadata)
        external
        returns (address vault)
    {
        require(bytes(name).length > 0 && bytes(name).length <= 48, "name");
        require(bytes(symbol).length > 0 && bytes(symbol).length <= 12, "symbol");
        require(bytes(metadata).length <= 512, "metadata");
        vault = address(new AgentVault(msg.sender, name, symbol, metadata));
        vaults.push(vault);
        _byOwner[msg.sender].push(vault);
        isVault[vault] = true;
        emit VaultCreated(vault, msg.sender, name, symbol);
    }

    function vaultCount() external view returns (uint256) {
        return vaults.length;
    }

    /// @notice Newest first.
    function latest(uint256 count) external view returns (address[] memory out) {
        uint256 n = vaults.length;
        if (count > n) count = n;
        out = new address[](count);
        for (uint256 i = 0; i < count; i++) out[i] = vaults[n - 1 - i];
    }

    function vaultsOf(address owner) external view returns (address[] memory) {
        return _byOwner[owner];
    }
}
