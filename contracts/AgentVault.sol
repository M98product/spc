// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Spacexium AgentVault
/// @notice An equity-powered vault for one autonomous agent on Elysium.
///  - Anyone can invest HYPE and receive transferable equity shares.
///  - The owner gives the agent a scoped session key: daily cap, expiry, allowed targets.
///  - The agent spends only through execute(), inside those limits.
///  - Revenue sent to the vault raises the value of every share.
///  - Holders can always redeem, even while the agent is paused.
contract AgentVault {
    // ---------- equity shares (ERC-20) ----------
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // ---------- agent policy ----------
    address public owner;
    address public agent;
    uint64 public agentExpiry;
    uint256 public dailyCap;
    bool public paused;
    bool public anyTarget;
    mapping(address => bool) public allowedTarget;
    uint256 public spentToday;
    uint256 public dayIndex;

    // ---------- accounting ----------
    uint256 public totalInvested;
    uint256 public totalRedeemed;
    uint256 public totalSpent;
    uint256 public totalRevenue;
    uint256 public executions;
    string public metadata;
    uint256 public immutable createdAt;

    uint256 private constant VIRTUAL_SHARES = 1;
    uint256 private _lock = 1;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Invested(address indexed investor, uint256 assets, uint256 shares);
    event Redeemed(address indexed investor, uint256 shares, uint256 assets);
    event Revenue(address indexed from, uint256 assets);
    event AgentSet(address indexed agent, uint256 dailyCap, uint64 expiry);
    event AgentRevoked(address indexed agent);
    event TargetSet(address indexed target, bool allowed);
    event AnyTargetSet(bool allowed);
    event Paused(bool paused);
    event Executed(address indexed to, uint256 value, bytes4 selector);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event MetadataSet(string metadata);

    error NotOwner();
    error NotAgent();
    error AgentPaused();
    error KeyExpired();
    error TargetNotAllowed();
    error CapExceeded();
    error ZeroAmount();
    error TransferFailed();
    error Reentrancy();
    error InsufficientShares();
    error BadAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address owner_, string memory name_, string memory symbol_, string memory metadata_) {
        if (owner_ == address(0)) revert BadAddress();
        owner = owner_;
        name = name_;
        symbol = symbol_;
        metadata = metadata_;
        createdAt = block.timestamp;
        emit OwnershipTransferred(address(0), owner_);
    }

    /// @notice Plain transfers into the vault are agent revenue: they raise the share price.
    receive() external payable {
        totalRevenue += msg.value;
        emit Revenue(msg.sender, msg.value);
    }

    // ---------- equity ----------
    function totalAssets() public view returns (uint256) {
        return address(this).balance;
    }

    function previewInvest(uint256 assets) public view returns (uint256) {
        return (assets * (totalSupply + VIRTUAL_SHARES)) / (totalAssets() + 1);
    }

    function previewRedeem(uint256 shares) public view returns (uint256) {
        return (shares * (totalAssets() + 1)) / (totalSupply + VIRTUAL_SHARES);
    }

    /// @notice Value of 1e18 shares, in wei.
    function sharePrice() external view returns (uint256) {
        return previewRedeem(1e18);
    }

    function invest() external payable nonReentrant returns (uint256 shares) {
        if (msg.value == 0) revert ZeroAmount();
        uint256 assetsBefore = address(this).balance - msg.value;
        shares = (msg.value * (totalSupply + VIRTUAL_SHARES)) / (assetsBefore + 1);
        if (shares == 0) revert ZeroAmount();
        _mint(msg.sender, shares);
        totalInvested += msg.value;
        emit Invested(msg.sender, msg.value, shares);
    }

    function redeem(uint256 shares) external nonReentrant returns (uint256 assets) {
        if (shares == 0) revert ZeroAmount();
        if (balanceOf[msg.sender] < shares) revert InsufficientShares();
        assets = previewRedeem(shares);
        _burn(msg.sender, shares);
        totalRedeemed += assets;
        (bool ok, ) = msg.sender.call{value: assets}("");
        if (!ok) revert TransferFailed();
        emit Redeemed(msg.sender, shares, assets);
    }

    // ---------- agent ----------
    function remainingToday() public view returns (uint256) {
        if (block.timestamp / 1 days != dayIndex) return dailyCap;
        return spentToday >= dailyCap ? 0 : dailyCap - spentToday;
    }

    function execute(address to, uint256 value, bytes calldata data)
        external
        nonReentrant
        returns (bytes memory result)
    {
        if (msg.sender != agent || agent == address(0)) revert NotAgent();
        if (paused) revert AgentPaused();
        if (block.timestamp >= agentExpiry) revert KeyExpired();
        if (to == address(this) || to == address(0)) revert TargetNotAllowed();
        if (!anyTarget && !allowedTarget[to]) revert TargetNotAllowed();

        uint256 day = block.timestamp / 1 days;
        if (day != dayIndex) {
            dayIndex = day;
            spentToday = 0;
        }
        if (spentToday + value > dailyCap) revert CapExceeded();
        spentToday += value;
        totalSpent += value;
        executions += 1;

        bool ok;
        (ok, result) = to.call{value: value}(data);
        if (!ok) {
            assembly {
                revert(add(result, 32), mload(result))
            }
        }
        bytes4 selector = data.length >= 4 ? bytes4(data[:4]) : bytes4(0);
        emit Executed(to, value, selector);
    }

    // ---------- owner ----------
    function setAgent(address agent_, uint256 dailyCap_, uint64 expiry_) external onlyOwner {
        if (agent_ == address(0) || agent_ == address(this)) revert BadAddress();
        agent = agent_;
        dailyCap = dailyCap_;
        agentExpiry = expiry_;
        emit AgentSet(agent_, dailyCap_, expiry_);
    }

    function revokeAgent() external onlyOwner {
        emit AgentRevoked(agent);
        agent = address(0);
        agentExpiry = 0;
    }

    function setTarget(address target, bool allowed) external onlyOwner {
        allowedTarget[target] = allowed;
        emit TargetSet(target, allowed);
    }

    function setAnyTarget(bool allowed) external onlyOwner {
        anyTarget = allowed;
        emit AnyTargetSet(allowed);
    }

    function setPaused(bool paused_) external onlyOwner {
        paused = paused_;
        emit Paused(paused_);
    }

    function setMetadata(string calldata metadata_) external onlyOwner {
        metadata = metadata_;
        emit MetadataSet(metadata_);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert BadAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    // ---------- ERC-20 ----------
    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < value) revert InsufficientShares();
            allowance[from][msg.sender] = allowed - value;
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) internal {
        if (to == address(0)) revert BadAddress();
        if (balanceOf[from] < value) revert InsufficientShares();
        unchecked {
            balanceOf[from] -= value;
        }
        balanceOf[to] += value;
        emit Transfer(from, to, value);
    }

    function _mint(address to, uint256 value) internal {
        totalSupply += value;
        balanceOf[to] += value;
        emit Transfer(address(0), to, value);
    }

    function _burn(address from, uint256 value) internal {
        balanceOf[from] -= value;
        totalSupply -= value;
        emit Transfer(from, address(0), value);
    }
}
