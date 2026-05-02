<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\DB;

class ShopifyController extends Controller
{   
    
    private $token;
    private $shop;
    private $apiVersion = "2025-01";

    public function __construct()
    {
        $this->shop = config('shopify.shop');

        $session = DB::table('sessions')
            ->where('shop', $this->shop)
            ->first();

        if (!$session) {
            abort(401, 'Session not found');
        }

        $this->token = $session->access_token;
    }

    public function graphql(Request $request)
    {
        try {

            //$shop = $this->shop;
            $token = $this->token;
            //$apiVersion = $this->apiVersion;
            
            $query = $request->input('query');
            $variables = $request->input('variables');

            $response = Http::withHeaders([
                'X-Shopify-Access-Token' => $token,
                'Content-Type' => 'application/json',
            ])->post(env('SHOPIFY_GRAPHQL_URL'), [
                'query' => $query,
                'variables' => $variables,
            ]);

            return response()->json($response->json());

        } catch (\Exception $e) {
            return response()->json([
                'error' => $e->getMessage()
            ], 500);
        }
    }
}