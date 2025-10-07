// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/interfaces/VRFCoordinatorV2Interface.sol";
import "@chainlink/contracts/src/v0.8/VRFConsumerBaseV2.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract SimpleProvablyFairCasino is VRFConsumerBaseV2, Ownable, ReentrancyGuard {
    VRFCoordinatorV2Interface COORDINATOR;
    uint64 public s_subscriptionId;
    bytes32 public s_keyHash;
    uint32 callbackGasLimit = 200000;
    uint16 requestConfirmations = 3;

    struct Bet {
        address player;
        uint256 amount;
        uint8 choice; // 0 or 1
    }

    uint256 public houseEdgeBps; // basis points (10000 = 100%)
    uint256 public maxBet; // enforce a cap
    mapping(uint256 => Bet) public bets; // requestId => Bet

    event BetPlaced(address indexed player, uint256 indexed requestId, uint256 amount, uint8 choice);
    event BetResolved(address indexed player, uint256 indexed requestId, uint8 result, uint256 payout, bool playerWon);

    constructor(
        address vrfCoordinator,
        bytes32 keyHash,
        uint64 subscriptionId,
        uint256 _houseEdgeBps,
        uint256 _maxBet
    ) VRFConsumerBaseV2(vrfCoordinator) {
        COORDINATOR = VRFCoordinatorV2Interface(vrfCoordinator);
        s_keyHash = keyHash;
        s_subscriptionId = subscriptionId;
        houseEdgeBps = _houseEdgeBps;
        maxBet = _maxBet;
    }

    // Player calls this with exact ETH, picks 0 or 1
    function placeBet(uint8 choice) external payable nonReentrant returns (uint256 requestId) {
        require(choice == 0 || choice == 1, "Invalid choice");
        require(msg.value > 0, "No ETH sent");
        require(msg.value <= maxBet, "Bet too large");
        require(address(this).balance >= msg.value * 2, "Contract cannot cover potential payout");

        // Request randomness
        requestId = COORDINATOR.requestRandomWords(
            s_keyHash,
            s_subscriptionId,
            requestConfirmations,
            callbackGasLimit,
            1
        );

        bets[requestId] = Bet({
            player: msg.sender,
            amount: msg.value,
            choice: choice
        });

        emit BetPlaced(msg.sender, requestId, msg.value, choice);
    }

    // Chainlink VRF callback
    function fulfillRandomWords(uint256 requestId, uint256[] memory randomWords) internal override {
        Bet memory bet = bets[requestId];
        require(bet.player != address(0), "Unknown bet");

        uint8 result = uint8(randomWords[0] % 2); // 0 or 1
        bool playerWon = (result == bet.choice);
        uint256 payout = 0;

        if (playerWon) {
            // compute payout with house edge
            uint256 gross = bet.amount * 2;
            uint256 fee = (gross * houseEdgeBps) / 10000;
            payout = gross - fee;
            (bool sent, ) = bet.player.call{value: payout}("");
            require(sent, "Payout failed");
        }

        delete bets[requestId];
        emit BetResolved(bet.player, requestId, result, payout, playerWon);
    }

    // TEST-ONLY helper: resolve a bet with a supplied random word.
    # This function exists to make local unit testing straightforward.
    # IMPORTANT: Remove or restrict this in production (e.g., onlyOwner + use multisig).
    function resolveBetForTest(uint256 requestId, uint256 randomWord) external onlyOwner {
        Bet memory bet = bets[requestId];
        require(bet.player != address(0), "Unknown bet");

        uint8 result = uint8(randomWord % 2);
        bool playerWon = (result == bet.choice);
        uint256 payout = 0;

        if (playerWon) {
            uint256 gross = bet.amount * 2;
            uint256 fee = (gross * houseEdgeBps) / 10000;
            payout = gross - fee;
            (bool sent, ) = bet.player.call{value: payout}("");
            require(sent, "Payout failed");
        }

        delete bets[requestId];
        emit BetResolved(bet.player, requestId, result, payout, playerWon);
    }

    // Owner functions
    function setHouseEdge(uint256 bps) external onlyOwner {
        require(bps <= 1000, "Edge too high"); // <=10%
        houseEdgeBps = bps;
    }

    function setMaxBet(uint256 _maxBet) external onlyOwner {
        maxBet = _maxBet;
    }

    // Owner can withdraw profits (use multisig in production)
    function withdraw(uint256 amount, address payable to) external onlyOwner {
        require(address(this).balance >= amount, "Insufficient balance");
        to.transfer(amount);
    }

    // Receive fallback to accept funds
    receive() external payable {}
