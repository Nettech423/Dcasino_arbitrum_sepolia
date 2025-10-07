import React, {useState, useEffect} from 'react';
import { ethers } from 'ethers';
import CasinoABI from '../../backend/artifacts/contracts/SimpleProvablyFairCasino.sol/SimpleProvablyFairCasino.json';

const CONTRACT_ADDRESS = "0xYourDeployedContract"; // replace after deploy

export default function BetUI(){
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [betAmount, setBetAmount] = useState("0.01");
  const [status, setStatus] = useState("Disconnected");
  const [account, setAccount] = useState(null);

  async function connect(){
    if(!window.ethereum) return alert("Install MetaMask");
    const prov = new ethers.BrowserProvider(window.ethereum);
    await prov.send("eth_requestAccounts", []);
    const s = await prov.getSigner();
    setProvider(prov);
    setSigner(s);
    const c = new ethers.Contract(CONTRACT_ADDRESS, CasinoABI.abi, s);
    setContract(c);
    const a = await s.getAddress();
    setAccount(a);
    setStatus("Connected: " + a.substring(0,6));
  }

  async function placeBet(choice){
    if(!contract) return alert("Connect wallet");
    setStatus("Sending transaction...");
    try{
      const tx = await contract.placeBet(choice, { value: ethers.parseEther(betAmount) });
      setStatus("Waiting for confirmation...");
      await tx.wait();
      setStatus("Bet placed — awaiting result (watch events in console).");
    }catch(e){
      console.error(e);
      setStatus("Error: " + (e.message || e.toString()));
    }
  }

  useEffect(()=>{
    if(!provider) return;
    const c = contract ? contract : null;
    if(!c) return;
    const onPlaced = (player, requestId, amount, choice) => {
      console.log("BetPlaced", player, requestId.toString(), ethers.formatEther(amount), choice.toString());
    };
    const onResolved = (player, requestId, result, payout, playerWon) => {
      console.log("BetResolved", player, requestId.toString(), result.toString(), ethers.formatEther(payout), playerWon);
    };
    c.on && c.on("BetPlaced", onPlaced);
    c.on && c.on("BetResolved", onResolved);
    return ()=>{
      c.off && c.off("BetPlaced", onPlaced);
      c.off && c.off("BetResolved", onResolved);
    }
  }, [contract, provider]);

  return (
    <div>
      <div style={{marginBottom:10}}>
        <button onClick={connect}>Connect Wallet</button>
        <span style={{marginLeft:10}}>{status}</span>
      </div>
      <div>
        <input value={betAmount} onChange={(e)=>setBetAmount(e.target.value)} style={{width:120}} />
        <button onClick={()=>placeBet(0)}>Bet 0</button>
        <button onClick={()=>placeBet(1)}>Bet 1</button>
      </div>
      <p>Account: {account}</p>
    </div>
  )
}
